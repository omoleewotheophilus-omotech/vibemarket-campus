import { NextRequest, NextResponse, after } from "next/server";
import crypto from "crypto";
import { mutate, readDB } from "@/lib/db";
import { createSession, currentUser, destroySession, hashPassword, isEmailVerified, newId, publicUser, sha256, verifyPassword } from "@/lib/auth";
import { emailVerificationEnabled, passwordResetEmail, sellerDigestEmail, sendMail, smtpConfigured, verificationEmail } from "@/lib/mail";
import { selectShowcasePool } from "@/lib/showcase";
import { backupCsv, buildBackupExport, digestText, estimateDbBytes, foundingRank, foundingSummary, isFoundingStore, onboardingChecklist, sellerDigest, sellersDueDigest, sellersDueInactivityNudge, SKIPPABLE_STEPS } from "@/lib/growth";
import { flushPushQueue, pushConfigured, queuePush, vapidPublicKey } from "@/lib/push";
import { BUYER_REVIEW_TAGS, CATEGORIES, DB, FULL_ADMIN_EMAIL, ORDER_TRANSITIONS, Order, OrderStatus, Product, Store, slugify } from "@/lib/types";
import { buyerRating, buyerReviewFor, isBuyerReviewRevealed, isReviewVisible, orderReviewsRevealed, publicSellerResponse, reliability, reviewRevealAt, reviewSummary, sellerResponse, visibleReviews } from "@/lib/trust";

export const dynamic = "force-dynamic";
const now = () => new Date().toISOString();
const err = (msg: string, status = 400, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error: msg, ...extra }, { status });
const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

const MAX_IMAGE_CHARS = 600_000; // ~450KB binary per image after client compression
function validImages(images: unknown, max = 6): string[] | null {
  if (images === undefined) return [];
  if (!Array.isArray(images) || images.length > max) return null;
  for (const i of images) {
    if (typeof i !== "string" || i.length > MAX_IMAGE_CHARS) return null;
    if (i && !i.startsWith("data:image/")) return null;
  }
  return images.filter(Boolean);
}
const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/* ---------- email verification ----------
 * Dormant until SMTP env vars exist: no gating, no pretending codes were
 * sent. Once SMTP is configured, sending + gating switch on automatically.
 * Existing accounts (emailVerified undefined) are grandfathered verified. */
const VERIFY_TTL_MS = 15 * 60_000;
const VERIFY_RESEND_COOLDOWN_MS = 60_000;
const VERIFY_MAX_ATTEMPTS = 5;
const verifyCodeHash = (userId: string, code: string) => sha256(`${userId}:${code}`);
function issueVerifyCode(u: DB["users"][number]): string {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  u.verifyCodeHash = verifyCodeHash(u.id, code);
  u.verifyCodeExpiry = new Date(Date.now() + VERIFY_TTL_MS).toISOString();
  u.verifyCodeAttempts = 0;
  u.verifyCodeLastSentAt = now();
  return code;
}
async function sendVerifyCode(u: { email: string; name: string }, code: string) {
  if (!emailVerificationEnabled()) return { sent: false, configured: false };
  try { return await sendMail({ to: u.email, ...verificationEmail(code, u.name) }); }
  catch { return { sent: false, configured: emailVerificationEnabled() }; }
}
/** 403 response when the action needs a verified email, else null. */
function requireVerifiedEmail(user: DB["users"][number], action: string) {
  if (!emailVerificationEnabled() || isEmailVerified(user)) return null;
  return err(`Verify your email first to ${action}. We sent a 6-digit code to ${user.email}.`,
    403, { code: "email_unverified" });
}

function notify(db: DB, userId: string, title: string, message: string, link?: string, pushBody?: string) {
  db.notifications.push({ id: newId(), userId, title, message, link, isRead: false, createdAt: now() });
  // Web Push alongside the in-app notification. Body is generic + product/store
  // name only — never message text or payment details.
  queuePush(userId, { title, body: pushBody || "Open VibeMarket to see the details.", url: link || "/notifications" });
}
const publicStore = (s: Store) => ({ ...s });
function enrichStore(db: DB, s: Store) {
  const summary = reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === s.id)));
  return { ...publicStore(s), founding: isFoundingStore(db, s), foundingRank: foundingRank(db, s.id),
    featured: !!s.featured, rating: summary.rating, reviewCount: summary.total,
    verifiedReviewCount: summary.verifiedCount, customerReviewCount: summary.customerCount,
    reliability: reliability(db, s.ownerId),
    response: publicSellerResponse(db, s),
    productCount: db.products.filter((p) => p.storeId === s.id && p.isAvailable).length };
}
function enrichProduct(db: DB, p: Product) {
  const store = db.stores.find((s) => s.id === p.storeId);
  const reviews = visibleReviews(db, db.reviews.filter((r) => r.productId === p.id));
  const summary = reviewSummary(reviews);
  const storeSummary = store ? reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))) : null;
  return { ...p, storeName: store?.name || "Store", storeSlug: store?.slug || "",
    storeLogoUrl: store?.logoUrl || "", storeVerified: !!store?.verified,
    storeFounding: store ? isFoundingStore(db, store) : false, storeFeatured: !!store?.featured,
    reviewCount: summary.total, rating: summary.rating,
    verifiedReviewCount: summary.verifiedCount, customerReviewCount: summary.customerCount,
    storeRating: storeSummary?.rating ?? null, storeReviewCount: storeSummary?.total ?? 0,
    storeReliability: store ? reliability(db, store.ownerId) : null,
    storeResponse: store ? publicSellerResponse(db, store) : null,
    saves: db.savedProducts.filter((x) => x.productId === p.id).length };
}
const publicReview = (db: DB, r: DB["reviews"][number]) => ({
  ...r, kind: r.kind || "verified_order",
  buyerName: r.buyerName || db.users.find((u) => u.id === r.buyerId)?.name || "Buyer",
});
const publicBuyerReview = (db: DB, r: DB["buyerReviews"][number]) => ({
  ...r, kind: "buyer_review" as const,
  sellerName: r.sellerName || db.users.find((u) => u.id === r.sellerId)?.name || "Seller",
  buyerName: r.buyerName || db.users.find((u) => u.id === r.buyerId)?.name || "Buyer",
  storeName: db.stores.find((s) => s.id === r.storeId)?.name || "",
});
/** Reveal both blind reviews for an order (inside a mutate): stamps
 *  revealedAt and notifies each party about the review ABOUT them.
 *  Returns true if anything was newly revealed. */
function revealOrderReviews(db: DB, o: Order): boolean {
  const sellerRev = db.reviews.find((r) => r.orderId === o.id && r.kind !== "customer" && r.blind && !r.revealedAt);
  const buyerRev = (db.buyerReviews || []).find((r) => r.orderId === o.id && !r.revealedAt);
  if (!sellerRev && !buyerRev) return false;
  if (sellerRev) sellerRev.revealedAt = now();
  if (buyerRev) buyerRev.revealedAt = now();
  if (buyerRev) notify(db, o.buyerId, "A seller review about you is now visible",
    `The seller of order ${o.reference} (${o.productName}) reviewed you as a buyer. See it in your profile under "Reviews about you".`,
    "/profile", "A seller review about you is now visible on VibeMarket.");
  if (sellerRev) notify(db, o.sellerId, "A buyer review about your store is now visible",
    `The buyer of order ${o.reference} (${o.productName}) left a verified-order review. It now counts in your store rating.`,
    `/orders/${o.id}`, "A buyer review about your store is now visible.");
  return true;
}
/** Lazy 7-day reveal sweep: cheap read first, writes only when a reveal
 *  is actually due. Called on order/profile/message/admin reads so the
 *  reveal + notification happen without a cron job. */
async function sweepReviewReveals() {
  const db = await readDB();
  const due = db.orders.some((o) => o.status === "completed" && orderReviewsRevealed(db, o) &&
    (db.reviews.some((r) => r.orderId === o.id && r.blind && !r.revealedAt) ||
     (db.buyerReviews || []).some((r) => r.orderId === o.id && !r.revealedAt)));
  if (!due) return;
  await mutate((db2) => {
    for (const o of db2.orders)
      if (o.status === "completed" && orderReviewsRevealed(db2, o)) revealOrderReviews(db2, o);
  });
}
/** Prompt both sides to review each other when an order completes. */
function promptReviews(db: DB, o: Order) {
  notify(db, o.sellerId, "Order completed — review the buyer",
    `Order ${o.reference} (${o.productName}) is completed. Rate the buyer: did they show up and pay as agreed? Reviews stay hidden until both sides submit or 7 days pass.`,
    `/orders/${o.id}`, `Order completed. Tap to review the buyer.`);
  notify(db, o.buyerId, "Order completed — review the seller",
    `Order ${o.reference} (${o.productName}) is completed. Rate the seller. Reviews stay hidden until both sides submit or 7 days pass.`,
    `/orders/${o.id}`, `Order completed. Tap to review the seller.`);
}
/** 4-digit handover code, derived from order id + version + server secret.
 *  Never stored; only ever returned to the buyer of that order. */
function handoverCode(o: Order): string {
  const secret = process.env.AUTH_SECRET || "dev-only-secret-change-me";
  const h = crypto.createHmac("sha256", secret)
    .update(`handover:${o.id}:${o.handoverCodeVersion || 0}`).digest();
  return String(h.readUInt32BE(0) % 10000).padStart(4, "0");
}
const isPOD = (o: Order) => o.paymentMethod === "pay_on_delivery";
/** Strip anything the other party must not see (handover code internals). */
function publicOrder(o: Order, viewerId: string) {
  const { handoverCodeVersion: _v, handoverAttempts: _a, ...rest } = o as any;
  return { ...rest,
    ...(isPOD(o) && o.status === "meetup_confirmed" && o.buyerId === viewerId
      ? { handoverCode: handoverCode(o) } : {}) };
}

/** Weekly seller digest + 14-day inactivity nudge. In-app notification +
 *  push (via notify) + email when SMTP is configured. Per-seller stamps
 *  dedupe: digest max once/7 days, nudge max once/14 days, opt-out honoured.
 *  Zero-activity sellers still get an honestly-labelled digest with a tip. */
async function runSellerDigests(opts: { force?: boolean } = {}) {
  const emails: { to: string; name: string; title: string; message: string }[] = [];
  const result = await mutate((db) => {
    const nowMs = Date.now();
    const due = opts.force
      ? db.users.filter((u) => u.role === "seller" && !u.isSuspended &&
          u.notificationPrefs?.sellerDigest !== false &&
          db.stores.some((s) => s.ownerId === u.id))
      : sellersDueDigest(db, nowMs);
    let digestsSent = 0;
    for (const u of due) {
      const d = sellerDigest(db, u.id, nowMs);
      if (!d) continue;
      const { title, message } = digestText(d);
      notify(db, u.id, title, message, "/sell",
        `Your weekly summary: ${d.productViews} product views, ${d.messages} messages, ${d.orders} orders.`);
      u.lastDigestAt = now();
      emails.push({ to: u.email, name: u.name, title, message });
      digestsSent++;
    }
    let nudgesSent = 0;
    for (const u of sellersDueInactivityNudge(db, nowMs)) {
      const store = db.stores.find((s) => s.ownerId === u.id)!;
      const campus = db.campuses.find((c) => c.id === store.campusId)?.shortName || "your campus";
      notify(db, u.id, "Buyers are browsing your campus",
        `Your store ${store.name} has products listed but you have not been active recently. Students at ${campus} are browsing VibeMarket — check your messages and add a fresh product to get seen.`,
        "/sell", "Buyers are browsing your campus. Open your Seller Dashboard.");
      u.lastInactivityNudgeAt = now();
      nudgesSent++;
    }
    db.settings = db.settings || {};
    db.settings.lastDigestRunAt = now();
    return { digestsSent, nudgesSent, sellersConsidered: due.length };
  });
  let emailsSent = 0;
  if (smtpConfigured() || process.env.MAIL_OUTBOX_FILE) {
    for (const e of emails) {
      try { const r = await sendMail({ to: e.to, ...sellerDigestEmail(e.name, e.title, e.message) });
        if (r.sent) emailsSent++; } catch { /* digest already delivered in-app */ }
    }
  }
  return { ...result, emailsSent };
}

async function handlerInner(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const parts = (await ctx.params).path;
  const route = parts.join("/");
  const method = req.method;
  const body = method === "GET" ? {} : await req.json().catch(() => ({}));
  const user = await currentUser();
  if (user && (!user.lastActiveAt || Date.now() - Date.parse(user.lastActiveAt) > 15 * 60_000)) {
    const uid = user.id;
    after(async () => { await mutate((db) => {
      const x = db.users.find((y) => y.id === uid);
      if (x && (!x.lastActiveAt || Date.now() - Date.parse(x.lastActiveAt) > 15 * 60_000))
        x.lastActiveAt = now();
    }).catch(() => {}); });
  }
  const url = new URL(req.url);
  const q = url.searchParams;

  try {
    // ---------- public / bootstrap ----------
    if (route === "bootstrap" && method === "GET") {
      const db = await readDB();
      return ok({ user: user ? publicUser(user) : null, campuses: db.campuses, categories: CATEGORIES,
        emailVerification: { configured: emailVerificationEnabled(),
          verified: user ? isEmailVerified(user) : null,
          required: !!user && emailVerificationEnabled() && !isEmailVerified(user),
          lastSentAt: user?.verifyCodeLastSentAt || null },
        unread: user ? db.notifications.filter((n) => n.userId === user.id && !n.isRead).length : 0,
        hasStore: user ? db.stores.some((s) => s.ownerId === user.id) : false,
        unreadMessages: user ? db.messages.filter((m) => !m.isRead && m.senderId !== user.id &&
          db.conversations.some((c) => c.id === m.conversationId && (c.buyerId === user.id || c.sellerId === user.id))).length : 0 });
    }
    if (route === "home" && method === "GET") {
      const db = await readDB();
      const avail = db.products.filter((p) => p.isAvailable);
      const byNew = [...avail].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const popular = [...avail].sort((a, b) =>
        (b.views + db.savedProducts.filter((s) => s.productId === b.id).length * 3) -
        (a.views + db.savedProducts.filter((s) => s.productId === a.id).length * 3));
      const stores = [...db.stores].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const featuredStores = stores.filter((s) => s.featured);
      const featuredIds = new Set(featuredStores.map((s) => s.id));
      return ok({ featuredStores: featuredStores.slice(0, 8).map((s) => enrichStore(db, s)),
        featuredProducts: byNew.filter((p) => featuredIds.has(p.storeId)).slice(0, 8).map((p) => enrichProduct(db, p)),
        founding: foundingSummary(db),
        recent: byNew.slice(0, 12).map((p) => enrichProduct(db, p)),
        popular: popular.slice(0, 12).map((p) => enrichProduct(db, p)),
        stores: stores.slice(0, 12).map((s) => enrichStore(db, s)),
        categoryCounts: CATEGORIES.map((c) => ({ name: c, count: avail.filter((p) => p.category === c).length })),
        campuses: db.campuses });
    }
    if (route === "home/showcase" && method === "GET") {
      // Fair hero rotation pool (lib/showcase.ts): one product per store per
      // round, recency + new-seller boost, capped for performance.
      const db = await readDB();
      const storeCreated = new Map(db.stores.map((st) => [st.id, st.createdAt]));
      const pool = selectShowcasePool(db.products.filter((p) => p.isAvailable), storeCreated, { cap: 24 });
      return ok({ items: pool.map((p) => {
        const store = db.stores.find((st) => st.id === p.storeId);
        const campus = db.campuses.find((c) => c.id === p.campusId);
        return { id: p.id, name: p.name, price: p.price, image: p.images?.[0] || null,
          storeName: store?.name || "Store", campus: campus?.shortName || "", category: p.category };
      }) });
    }
    if (route === "products" && method === "GET") {
      const db = await readDB();
      let list = db.products.slice();
      const search = (q.get("search") || "").toLowerCase();
      if (search) list = list.filter((p) => {
        const store = db.stores.find((s) => s.id === p.storeId);
        return p.name.toLowerCase().includes(search) || p.description.toLowerCase().includes(search) ||
          (store?.name.toLowerCase().includes(search) ?? false);
      });
      if (q.get("category")) list = list.filter((p) => p.category === q.get("category"));
      if (q.get("campus")) list = list.filter((p) => p.campusId === q.get("campus"));
      if (q.get("storeId")) list = list.filter((p) => p.storeId === q.get("storeId"));
      if (q.get("available") === "1") list = list.filter((p) => p.isAvailable);
      const min = Number(q.get("min")), max = Number(q.get("max"));
      if (q.get("min") && !Number.isNaN(min)) list = list.filter((p) => p.price >= min);
      if (q.get("max") && !Number.isNaN(max)) list = list.filter((p) => p.price <= max);
      const sort = q.get("sort") || "newest";
      if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
      else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
      else if (sort === "popular") list.sort((a, b) => b.views - a.views);
      else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ok({ products: list.slice(0, 200).map((p) => enrichProduct(db, p)) });
    }
    if (parts[0] === "products" && parts.length === 2 && method === "GET") {
      const db = await readDB();
      const p = db.products.find((x) => x.id === parts[1]);
      if (!p) return err("Product not found", 404);
      const store = db.stores.find((s) => s.id === p.storeId);
      const related = db.products.filter((x) => x.id !== p.id && x.category === p.category && x.isAvailable)
        .slice(0, 8).map((x) => enrichProduct(db, x));
      return ok({ product: enrichProduct(db, p), store: store ? enrichStore(db, store) : null, related,
        reviews: visibleReviews(db, db.reviews.filter((r) => r.productId === p.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => publicReview(db, r)),
        savedByMe: user ? db.savedProducts.some((s) => s.userId === user.id && s.productId === p.id) : false });
    }
    if (parts[0] === "products" && parts[2] === "view" && method === "POST") {
      await mutate((db) => {
        const p = db.products.find((x) => x.id === parts[1]);
        if (p && p.sellerId !== user?.id) { p.views += 1; db.productViews.push({ id: newId(), productId: p.id, userId: user?.id, createdAt: now() }); }
      });
      return ok({ ok: true });
    }
    if (route === "stores" && method === "GET") {
      const db = await readDB();
      let list = db.stores.slice();
      const search = (q.get("search") || "").toLowerCase();
      if (search) list = list.filter((s) => s.name.toLowerCase().includes(search) || s.description.toLowerCase().includes(search));
      if (q.get("campus")) list = list.filter((s) => s.campusId === q.get("campus"));
      if (q.get("category")) list = list.filter((s) => s.category === q.get("category"));
      return ok({ stores: list.map((s) => enrichStore(db, s)) });
    }
    if (parts[0] === "stores" && parts.length === 2 && method === "GET") {
      const db = await readDB();
      const store = db.stores.find((s) => s.slug === parts[1]);
      if (!store) return err("Store not found", 404);
      return ok({ store: enrichStore(db, store),
        products: db.products.filter((p) => p.storeId === store.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => enrichProduct(db, p)),
        reviews: visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => publicReview(db, r)) });
    }

    // ---------- analytics beacon (public pages only, privacy-respecting) ----------
    if (route === "analytics/beacon" && method === "POST") {
      const rawPath = str(body.path, 500);
      let pathname = "", searchParams = new URLSearchParams();
      try { const u = new URL(rawPath, "https://vibemarket.com.ng");
        pathname = u.pathname; searchParams = u.searchParams; } catch { return ok({ ok: false }); }
      const PRIVATE = ["/admin", "/api", "/profile", "/orders", "/messages", "/saved",
        "/notifications", "/sell", "/verify-email", "/login", "/register",
        "/forgot-password", "/reset-password", "/offline"];
      if (!pathname || PRIVATE.some((p) => pathname === p || pathname.startsWith(p + "/")))
        return ok({ ok: false, tracked: false }); // never track private pages
      const day = now().slice(0, 10);
      const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
      const ua = req.headers.get("user-agent") || "";
      if (/bot|crawl|spider|preview/i.test(ua)) return ok({ ok: false, tracked: false });
      // Rotating daily hash: same visitor counts once per day, no raw IP stored.
      const visitorHash = sha256(`${day}:${ip}:${ua}:${process.env.AUTH_SECRET || "dev"}`).slice(0, 24);
      const ref = str(body.referrer, 500);
      let referrerType = "direct";
      try { if (ref) { const host = new URL(ref).hostname;
        referrerType = host.includes("vibemarket") ? "internal"
          : host.includes("google") ? "google"
          : host.includes("facebook") || host.includes("fb.") ? "facebook"
          : host.includes("whatsapp") ? "whatsapp"
          : host.includes("instagram") ? "instagram" : "other"; } } catch { referrerType = "other"; }
      await mutate((db) => {
        db.analyticsEvents = db.analyticsEvents || [];
        let pathType = "other", productId: string | undefined, storeId: string | undefined,
          category: string | undefined, campusId: string | undefined;
        if (pathname === "/") pathType = "home";
        else if (pathname === "/explore") { pathType = "explore";
          category = searchParams.get("category") || undefined;
          campusId = searchParams.get("campus") || undefined; }
        else if (pathname === "/stores") pathType = "stores";
        else if (pathname.startsWith("/product/")) { pathType = "product";
          const p = db.products.find((x) => x.id === pathname.split("/")[2]);
          if (p) { productId = p.id; storeId = p.storeId; category = p.category; campusId = p.campusId; } }
        else if (pathname.startsWith("/store/")) { pathType = "store";
          const st = db.stores.find((x) => x.slug === pathname.split("/")[2]);
          if (st) { storeId = st.id; category = st.category; campusId = st.campusId; } }
        else if (pathname.startsWith("/review/")) pathType = "review";
        const search = (searchParams.get("search") || "").trim().toLowerCase().slice(0, 80) || undefined;
        db.analyticsEvents.push({ id: newId(), day, pathType, productId, storeId,
          category, campusId, search, referrerType, visitorHash, createdAt: now() });
        // Retention: 90 days, hard cap so the JSON document stays lean.
        const cutoff = new Date(Date.now() - 90 * 86400_000).toISOString().slice(0, 10);
        db.analyticsEvents = db.analyticsEvents.filter((e) => e.day >= cutoff).slice(-30000);
      });
      return ok({ ok: true, tracked: true });
    }

    // ---------- shareable review link (public read) ----------
    if (parts[0] === "review-store" && parts.length === 2 && method === "GET") {
      const db = await readDB();
      const store = db.stores.find((s) => s.slug === parts[1]);
      if (!store) return err("Store not found", 404);
      const mine = user ? db.reviews.find((r) => r.storeId === store.id &&
        r.buyerId === user.id && r.kind === "customer") : undefined;
      return ok({ store: enrichStore(db, store),
        reviews: visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50)
          .map((r) => publicReview(db, r)),
        me: user ? { id: user.id, name: user.name, emailVerified: isEmailVerified(user),
          isOwner: store.ownerId === user.id } : null,
        myReview: mine ? publicReview(db, mine) : null,
        emailVerificationRequired: emailVerificationEnabled() });
    }

    // ---------- cron (secret-protected, no login) ----------
    if (route === "cron/seller-digest" && method === "POST") {
      const secret = process.env.CRON_SECRET || "";
      if (!secret) return err("Cron is not configured.", 503);
      const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "")
        || req.headers.get("x-cron-secret") || "";
      if (given.length !== secret.length ||
          !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret)))
        return err("Invalid cron secret.", 401);
      return ok({ ok: true, ...(await runSellerDigests()) });
    }

    // ---------- auth ----------
    if (route === "auth/register" && method === "POST") {
      const name = str(body.name, 120), email = str(body.email, 200).toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";
      const role = body.role === "seller" ? "seller" : "buyer";
      if (!name || !emailOk(email) || password.length < 8) return err("Enter your name, a valid email and a password of at least 8 characters.");
      const created = await mutate((db) => {
        if (db.users.some((u) => u.email === email)) return null;
        const u = { id: newId(), name, email, passwordHash: hashPassword(password), role,
          phone: str(body.phone, 40), campusId: db.campuses.some((c) => c.id === body.campusId) ? body.campusId : "lasustech",
          createdAt: now(), emailVerified: false, lastActiveAt: now() } as DB["users"][number];
        const code = issueVerifyCode(u);
        db.users.push(u); return { user: u, code };
      });
      if (!created) return err("An account with this email already exists. Try logging in.", 409);
      await createSession(created.user.id);
      const mail = await sendVerifyCode(created.user, created.code);
      return ok({ user: publicUser(created.user),
        emailVerification: { configured: mail.configured, sent: mail.sent, required: emailVerificationEnabled() } }, 201);
    }
    if (route === "auth/login" && method === "POST") {
      const db = await readDB();
      const u = db.users.find((x) => x.email === str(body.email, 200).toLowerCase());
      if (!u || !verifyPassword(String(body.password || ""), u.passwordHash)) return err("Invalid email or password.", 401);
      if (u.isSuspended) return err("This account has been suspended. Contact VibeMarket support.", 403);
      await mutate((db) => { const x = db.users.find((y) => y.id === u.id); if (x) x.lastActiveAt = now(); });
      await createSession(u.id);
      return ok({ user: publicUser(u) });
    }
    if (route === "auth/logout" && method === "POST") { await destroySession(); return ok({ ok: true }); }
    if (route === "auth/forgot" && method === "POST") {
      const email = str(body.email, 200).toLowerCase();
      const token = crypto.randomBytes(32).toString("base64url");
      const found = await mutate((db) => {
        const u = db.users.find((x) => x.email === email);
        if (!u) return false;
        u.resetTokenHash = sha256(token); u.resetTokenExpiry = new Date(Date.now() + 3600_000).toISOString();
        return true;
      });
      if (found) {
        try {
          const origin = process.env.APP_URL || url.origin;
          await sendMail({ to: email, ...passwordResetEmail(`${origin}/reset-password?token=${token}`) });
        } catch { /* never leak details */ }
      }
      // Always the same response; token is only ever sent by email (SMTP env required).
      return ok({ ok: true, message: "If an account exists for that email, a reset link has been sent." });
    }
    if (route === "auth/reset" && method === "POST") {
      const token = String(body.token || ""), password = String(body.password || "");
      if (!token || password.length < 8) return err("Invalid reset link or password too short.");
      const done = await mutate((db) => {
        const u = db.users.find((x) => x.resetTokenHash === sha256(token) &&
          x.resetTokenExpiry && x.resetTokenExpiry > now());
        if (!u) return false;
        u.passwordHash = hashPassword(password); u.resetTokenHash = undefined; u.resetTokenExpiry = undefined;
        return true;
      });
      if (!done) return err("This reset link is invalid or has expired.", 400);
      return ok({ ok: true });
    }

    // ---------- everything below requires login ----------
    if (!user) return err("Please log in first.", 401);
    if (user.isSuspended && route !== "auth/logout") return err("This account has been suspended.", 403);

    // ---------- email verification (logged in) ----------
    if (route === "auth/verify-email" && method === "POST") {
      if (isEmailVerified(user)) return ok({ ok: true, alreadyVerified: true, user: publicUser(user) });
      const code = str(body.code, 10).replace(/\s/g, "");
      if (!/^\d{6}$/.test(code)) return err("Enter the 6-digit code we sent to your email.");
      const result = await mutate((db) => {
        const u = db.users.find((x) => x.id === user.id)!;
        if (isEmailVerified(u)) return { ok: true as const, user: u };
        if (!u.verifyCodeHash) return { error: "No active code. Tap “Resend code” to get a new one.", status: 400 };
        if (!u.verifyCodeExpiry || u.verifyCodeExpiry <= now()) {
          u.verifyCodeHash = undefined;
          return { error: "That code has expired. Tap “Resend code” to get a new one.", status: 400 };
        }
        const given = verifyCodeHash(u.id, code);
        const match = given.length === u.verifyCodeHash.length &&
          crypto.timingSafeEqual(Buffer.from(given), Buffer.from(u.verifyCodeHash));
        if (!match) {
          u.verifyCodeAttempts = (u.verifyCodeAttempts || 0) + 1;
          if (u.verifyCodeAttempts >= VERIFY_MAX_ATTEMPTS) {
            u.verifyCodeHash = undefined; u.verifyCodeExpiry = undefined;
            return { error: "Too many incorrect attempts. That code is no longer valid — tap “Resend code” for a new one.", status: 400 };
          }
          const left = VERIFY_MAX_ATTEMPTS - u.verifyCodeAttempts;
          return { error: `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`, status: 400 };
        }
        u.emailVerified = true;
        u.verifyCodeHash = undefined; u.verifyCodeExpiry = undefined;
        u.verifyCodeAttempts = 0; u.verifyCodeLastSentAt = undefined;
        return { ok: true as const, user: u };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok({ ok: true, user: publicUser(result.user) });
    }
    if (route === "auth/resend-verification" && method === "POST") {
      if (isEmailVerified(user)) return ok({ ok: true, alreadyVerified: true });
      if (!emailVerificationEnabled())
        return ok({ ok: false, configured: false,
          message: "Email sending is not configured yet, so verification is not active. You can keep using VibeMarket." });
      const lastSent = user.verifyCodeLastSentAt ? Date.parse(user.verifyCodeLastSentAt) : 0;
      const waitMs = lastSent + VERIFY_RESEND_COOLDOWN_MS - Date.now();
      if (waitMs > 0)
        return err(`Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting another code.`,
          429, { retryAfterSeconds: Math.ceil(waitMs / 1000) });
      const issued = await mutate((db) => {
        const u = db.users.find((x) => x.id === user.id)!;
        return { user: { email: u.email, name: u.name }, code: issueVerifyCode(u) };
      });
      const mail = await sendVerifyCode(issued.user, issued.code);
      if (!mail.sent) return err("We could not send the email just now. Please try again in a few minutes.", 502);
      return ok({ ok: true, configured: mail.configured, sent: true,
        message: `A new 6-digit code was sent to ${user.email}.` });
    }

    if (route === "me" && method === "GET") return ok({ user: publicUser(user),
      emailVerification: { configured: emailVerificationEnabled(), verified: isEmailVerified(user),
        required: emailVerificationEnabled() && !isEmailVerified(user),
        lastSentAt: user.verifyCodeLastSentAt || null } });
    if (route === "me" && method === "PATCH") {
      const avatar = body.avatarUrl === undefined ? undefined : validImages([body.avatarUrl], 1);
      if (body.avatarUrl && (!avatar || !avatar.length)) return err("Profile picture is too large. Try a smaller image.");
      const updated = await mutate((db) => {
        const u = db.users.find((x) => x.id === user.id)!;
        if (body.name !== undefined) u.name = str(body.name, 120) || u.name;
        if (body.phone !== undefined) u.phone = str(body.phone, 40);
        if (avatar?.length) u.avatarUrl = avatar[0];
        if (body.campusId && db.campuses.some((c) => c.id === body.campusId)) u.campusId = body.campusId;
        if (body.sellerDigest !== undefined)
          u.notificationPrefs = { ...u.notificationPrefs, sellerDigest: !!body.sellerDigest };
        return u;
      });
      return ok({ user: publicUser(updated) });
    }
    if (route === "me/become-seller" && method === "POST") {
      const updated = await mutate((db) => { const u = db.users.find((x) => x.id === user.id)!; u.role = "seller"; return u; });
      return ok({ user: publicUser(updated) });
    }
    if (route === "me/onboarding" && method === "POST") {
      const action = str(body.action, 20);
      if (!["shared", "dismiss", "undismiss", "skip", "unskip"].includes(action)) return err("Unknown onboarding action.");
      const stepKey = str(body.step, 40);
      if ((action === "skip" || action === "unskip") && !SKIPPABLE_STEPS.includes(stepKey))
        return err("That step cannot be skipped — it is needed to start selling.");
      await mutate((db) => {
        const u = db.users.find((x) => x.id === user.id)!;
        u.onboarding = u.onboarding || {};
        if (action === "shared") u.onboarding.sharedLinkAt = now();
        if (action === "dismiss") u.onboarding.dismissedAt = now();
        if (action === "undismiss") u.onboarding.dismissedAt = undefined;
        if (action === "skip") u.onboarding.skippedSteps = [...new Set([...(u.onboarding.skippedSteps || []), stepKey])];
        if (action === "unskip") u.onboarding.skippedSteps = (u.onboarding.skippedSteps || []).filter((k) => k !== stepKey);
      });
      const db = await readDB();
      const me = db.users.find((x) => x.id === user.id)!;
      return ok({ onboarding: onboardingChecklist(db, me, { emailVerified: !emailVerificationEnabled() || isEmailVerified(me),
        pushDevices: (db.pushSubscriptions || []).filter((s) => s.userId === me.id).length }) });
    }
    if (route === "me/password" && method === "POST") {
      if (!verifyPassword(String(body.current || ""), user.passwordHash)) return err("Current password is incorrect.", 401);
      if (String(body.next || "").length < 8) return err("New password must be at least 8 characters.");
      await mutate((db) => { db.users.find((x) => x.id === user.id)!.passwordHash = hashPassword(String(body.next)); });
      return ok({ ok: true });
    }
    if (route === "me/saved" && method === "GET") {
      const db = await readDB();
      const ids = db.savedProducts.filter((s) => s.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => s.productId);
      return ok({ products: ids.map((id) => db.products.find((p) => p.id === id)).filter(Boolean).map((p) => enrichProduct(db, p as Product)) });
    }
    if (route === "me/recently-viewed" && method === "GET") {
      const db = await readDB();
      const seen: string[] = [];
      for (const v of db.productViews.filter((x) => x.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
        if (!seen.includes(v.productId)) seen.push(v.productId);
      return ok({ products: seen.slice(0, 24).map((id) => db.products.find((p) => p.id === id)).filter(Boolean).map((p) => enrichProduct(db, p as Product)) });
    }
    if (parts[0] === "products" && parts[2] === "save" && method === "POST") {
      const saved = await mutate((db) => {
        const i = db.savedProducts.findIndex((s) => s.userId === user.id && s.productId === parts[1]);
        if (i >= 0) { db.savedProducts.splice(i, 1); return false; }
        if (!db.products.some((p) => p.id === parts[1])) return null;
        db.savedProducts.push({ id: newId(), userId: user.id, productId: parts[1], createdAt: now() });
        return true;
      });
      if (saved === null) return err("Product not found", 404);
      return ok({ saved });
    }

    // ---------- store (seller) ----------
    if (route === "me/store" && method === "GET") {
      const db = await readDB();
      return ok({ store: db.stores.find((s) => s.ownerId === user.id) || null });
    }
    if (route === "stores" && method === "POST") {
      if (user.role !== "seller") return err("Activate seller mode first.", 403);
      const gate = requireVerifiedEmail(user, "create your store"); if (gate) return gate;
      const name = str(body.name, 120);
      if (!name) return err("Store name is required.");
      const logo = validImages(body.logoUrl ? [body.logoUrl] : [], 1);
      const cover = validImages(body.coverUrl ? [body.coverUrl] : [], 1);
      if (logo === null || cover === null) return err("Logo/cover image is too large.");
      const result = await mutate((db) => {
        if (db.stores.some((s) => s.ownerId === user.id)) return { error: "You already have a store." };
        let slug = slugify(name), n = 2;
        while (db.stores.some((s) => s.slug === slug)) slug = `${slugify(name)}-${n++}`;
        const store: Store = { id: newId(), ownerId: user.id, name, slug,
          description: str(body.description, 2000), category: str(body.category, 80) || "Other",
          campusId: db.campuses.some((c) => c.id === body.campusId) ? body.campusId : "lasustech",
          logoUrl: logo[0], coverUrl: cover[0], publicPhone: str(body.publicPhone, 40),
          publicWhatsapp: str(body.publicWhatsapp, 40), publicEmail: str(body.publicEmail, 200),
          isAvailable: body.isAvailable !== false, verified: false, createdAt: now(), updatedAt: now() };
        db.stores.push(store); return { store };
      });
      if ("error" in result) return err(result.error as string, 409);
      return ok(result, 201);
    }
    if (route === "me/store" && method === "PATCH") {
      const logo = body.logoUrl === undefined ? undefined : validImages([body.logoUrl], 1);
      const cover = body.coverUrl === undefined ? undefined : validImages([body.coverUrl], 1);
      if ((body.logoUrl && !logo?.length) || (body.coverUrl && !cover?.length)) return err("Image is too large.");
      const store = await mutate((db) => {
        const s = db.stores.find((x) => x.ownerId === user.id);
        if (!s) return null;
        if (body.name !== undefined) s.name = str(body.name, 120) || s.name;
        if (body.description !== undefined) s.description = str(body.description, 2000);
        if (body.category !== undefined) s.category = str(body.category, 80);
        if (body.publicPhone !== undefined) s.publicPhone = str(body.publicPhone, 40);
        if (body.publicWhatsapp !== undefined) s.publicWhatsapp = str(body.publicWhatsapp, 40);
        if (body.publicEmail !== undefined) s.publicEmail = str(body.publicEmail, 200);
        if (body.isAvailable !== undefined) s.isAvailable = !!body.isAvailable;
        if (logo?.length) s.logoUrl = logo[0];
        if (cover?.length) s.coverUrl = cover[0];
        s.updatedAt = now(); return s; // note: verified can never be set via API
      });
      if (!store) return err("No store found.", 404);
      return ok({ store });
    }

    // ---------- products (seller CRUD) ----------
    const productInput = () => {
      const images = validImages(body.images);
      const price = Number(body.price);
      if (!str(body.name, 160)) return { error: "Product name is required." };
      if (!Number.isFinite(price) || price <= 0) return { error: "Enter a valid price in ₦." };
      if (!CATEGORIES.includes(body.category)) return { error: "Choose a category." };
      if (images === null) return { error: "Images are too large or too many (max 6, compressed)." };
      const stock = body.stock === null || body.stock === "" || body.stock === undefined ? null : Number(body.stock);
      if (stock !== null && (!Number.isInteger(stock) || stock < 0)) return { error: "Stock must be a whole number." };
      return { images, price, stock };
    };
    if (route === "products" && method === "POST") {
      if (user.role !== "seller") return err("Only sellers can list products.", 403);
      const gate = requireVerifiedEmail(user, "list products"); if (gate) return gate;
      const input = productInput();
      if ("error" in input) return err(input.error as string);
      const result = await mutate((db) => {
        const store = db.stores.find((s) => s.ownerId === user.id);
        if (!store) return { error: "Create your storefront first." };
        const p: Product = { id: newId(), storeId: store.id, sellerId: user.id,
          name: str(body.name, 160), description: str(body.description, 5000), price: input.price!,
          category: body.category, subcategory: str(body.subcategory, 80), images: input.images!,
          stock: input.stock!, condition: str(body.condition, 60),
          isAvailable: body.isAvailable !== false, campusId: store.campusId, views: 0,
          createdAt: now(), updatedAt: now() }; // published immediately, no approval step
        db.products.push(p); return { product: enrichProduct(db, p) };
      });
      if ("error" in result) return err(result.error as string, 409);
      return ok(result, 201);
    }
    if (parts[0] === "products" && parts.length === 2 && (method === "PATCH" || method === "DELETE")) {
      if (method === "PATCH") {
        const gate = requireVerifiedEmail(user, "edit products"); if (gate) return gate;
        const input = productInput();
        if ("error" in input) return err(input.error as string);
        const result = await mutate((db) => {
          const p = db.products.find((x) => x.id === parts[1]);
          if (!p) return { error: "Product not found", status: 404 };
          if (p.sellerId !== user.id) return { error: "You can only edit your own products.", status: 403 };
          Object.assign(p, { name: str(body.name, 160), description: str(body.description, 5000),
            price: input.price, category: body.category, subcategory: str(body.subcategory, 80),
            images: input.images, stock: input.stock, condition: str(body.condition, 60),
            isAvailable: body.isAvailable !== false, updatedAt: now() });
          return { product: enrichProduct(db, p) };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      const result = await mutate((db) => {
        const i = db.products.findIndex((x) => x.id === parts[1]);
        if (i < 0) return { error: "Product not found", status: 404 };
        if (db.products[i].sellerId !== user.id) return { error: "You can only delete your own products.", status: 403 };
        db.products.splice(i, 1);
        db.savedProducts = db.savedProducts.filter((s) => s.productId !== parts[1]);
        return { ok: true };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result);
    }
    if (route === "seller/products" && method === "GET") {
      const db = await readDB();
      return ok({ products: db.products.filter((p) => p.sellerId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => enrichProduct(db, p)) });
    }
    if (route === "seller/dashboard" && method === "GET") {
      const db = await readDB();
      const products = db.products.filter((p) => p.sellerId === user.id);
      const orders = db.orders.filter((o) => o.sellerId === user.id);
      const store = db.stores.find((s) => s.ownerId === user.id) || null;
      const summary = store ? reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))) : null;
      return ok({ store, stats: {
        totalProducts: products.length, availableProducts: products.filter((p) => p.isAvailable).length,
        totalOrders: orders.length, pendingOrders: orders.filter((o) => o.status === "pending_acceptance").length,
        completedOrders: orders.filter((o) => o.status === "completed").length,
        productViews: products.reduce((a, p) => a + p.views, 0) },
        reviewLink: store ? `https://vibemarket.com.ng/review/${store.slug}` : null,
        storeLink: store ? `https://vibemarket.com.ng/store/${store.slug}` : null,
        reviewSummary: summary, reliability: reliability(db, user.id),
        response: sellerResponse(db, user.id),
        onboarding: onboardingChecklist(db, db.users.find((u) => u.id === user.id) || user,
          { emailVerified: !emailVerificationEnabled() || isEmailVerified(user),
            pushDevices: (db.pushSubscriptions || []).filter((s) => s.userId === user.id).length }),
        founding: store ? { isFounding: isFoundingStore(db, store), rank: foundingRank(db, store.id),
          featured: !!store.featured, ...foundingSummary(db) } : null });
    }

    // ---------- orders ----------
    if (route === "orders" && method === "POST") {
      const gate = requireVerifiedEmail(user, "place orders"); if (gate) return gate;
      const quantity = Number(body.quantity);
      const idempotencyKey = str(body.idempotencyKey, 100);
      if (!idempotencyKey) return err("Missing idempotency key.");
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return err("Enter a valid quantity.");
      if (!str(body.buyerName, 120) || !str(body.buyerPhone, 40)) return err("Your name and phone number are required.");
      if (!["delivery", "collection"].includes(body.fulfilment)) return err("Choose delivery or campus collection.");
      const paymentMethod = body.paymentMethod === "pay_before_delivery"
        ? "pay_before_delivery" : "pay_on_delivery"; // default + recommended
      const result = await mutate((db) => {
        const existing = db.orders.find((o) => o.buyerId === user.id && o.idempotencyKey === idempotencyKey);
        if (existing) return { order: existing, duplicate: true };
        const p = db.products.find((x) => x.id === body.productId);
        if (!p) return { error: "Product not found", status: 404 };
        if (!p.isAvailable) return { error: "This product is currently unavailable.", status: 409 };
        if (p.stock !== null && quantity > p.stock) return { error: `Only ${p.stock} in stock.`, status: 409 };
        if (p.sellerId === user.id) return { error: "You cannot order your own product.", status: 400 };
        const order: Order = { id: newId(),
          reference: "VM-" + crypto.randomBytes(4).toString("hex").toUpperCase(),
          productId: p.id, storeId: p.storeId, buyerId: user.id, sellerId: p.sellerId,
          productName: p.name, productImage: p.images[0], unitPrice: p.price, quantity,
          total: p.price * quantity, // always calculated server-side from current price
          buyerName: str(body.buyerName, 120), buyerPhone: str(body.buyerPhone, 40),
          fulfilment: body.fulfilment, address: str(body.address, 500), message: str(body.message, 1000),
          paymentMethod, deliveryFee: paymentMethod === "pay_on_delivery" ? undefined : 0,
          status: "pending_acceptance", idempotencyKey,
          statusHistory: [{ status: "pending_acceptance", at: now(), by: user.id }],
          createdAt: now(), updatedAt: now() };
        db.orders.push(order);
        notify(db, p.sellerId, "New order received", `${order.buyerName} ordered ${quantity} × ${p.name} (${order.reference}).`, `/orders/${order.id}`, `New order for ${p.name}. Tap to view and accept.`);
        notify(db, user.id, "Order submitted", `Your order ${order.reference} for ${p.name} was sent to the seller.`, `/orders/${order.id}`, `Your order for ${p.name} was sent to the seller.`);
        return { order };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, result.duplicate ? 200 : 201);
    }
    if (route === "orders" && method === "GET") {
      await sweepReviewReveals();
      const db = await readDB();
      const asSeller = q.get("as") === "seller";
      const list = db.orders.filter((o) => asSeller ? o.sellerId === user.id : o.buyerId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ok({ orders: list.map((o) => ({ ...publicOrder(o, user.id),
        paymentProof: o.paymentProof ? { uploadedAt: o.paymentProof.uploadedAt, dataUrl: "" } : undefined,
        storeName: db.stores.find((s) => s.id === o.storeId)?.name || "",
        // Buyer rating is seller-facing only (never public).
        buyerRating: asSeller ? buyerRating(db, o.buyerId) : undefined,
        needsMyReview: o.status === "completed" && (asSeller
          ? !buyerReviewFor(db, o.id)
          : !db.reviews.some((r) => r.orderId === o.id && r.kind !== "customer")) })) });
    }
    if (parts[0] === "orders" && parts.length === 2 && method === "GET") {
      await sweepReviewReveals();
      const db = await readDB();
      const o = db.orders.find((x) => x.id === parts[1]);
      if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return err("Order not found", 404);
      const store = db.stores.find((s) => s.id === o.storeId);
      const isBuyer = o.buyerId === user.id;
      const revealed = o.status === "completed" && orderReviewsRevealed(db, o);
      const sellerRev = db.reviews.find((r) => r.orderId === o.id && r.kind !== "customer");
      const buyerRev = buyerReviewFor(db, o.id);
      return ok({ order: { ...publicOrder(o, user.id), storeName: store?.name || "",
        storeSlug: store?.slug || "", storeVerified: !!store?.verified,
        sellerReliability: reliability(db, o.sellerId), buyerReliability: reliability(db, o.buyerId),
        buyerRating: buyerRating(db, o.buyerId),
        sellerCompletedOrders: db.orders.filter((x) => x.sellerId === o.sellerId && x.status === "completed").length },
        isBuyer, isSeller: o.sellerId === user.id,
        hasReview: !!sellerRev, hasBuyerReview: !!buyerRev,
        // Blind reviews: author sees their own; the other party sees
        // content only after reveal. Existence flags carry no content.
        reviewState: { revealed, revealAt: reviewRevealAt(o),
          buyerReviewed: !!sellerRev, sellerReviewed: !!buyerRev },
        myReview: isBuyer
          ? (sellerRev ? { ...publicReview(db, sellerRev), revealed } : null)
          : (buyerRev ? { ...publicBuyerReview(db, buyerRev), revealed } : null),
        counterpartReview: revealed
          ? (isBuyer
              ? (buyerRev ? publicBuyerReview(db, buyerRev) : null)
              : (sellerRev ? publicReview(db, sellerRev) : null))
          : null });
    }
    if (parts[0] === "orders" && parts.length === 2 && method === "PATCH") {
      const result = await mutate((db) => {
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found", status: 404 };
        const isSeller = o.sellerId === user.id;
        // Payment instructions only (no status change): seller, after acceptance.
        if (body.paymentInstructions !== undefined && !body.status) {
          if (isPOD(o)) return { error: "This is a pay-on-delivery order — the buyer pays at the meetup after inspecting. No payment instructions needed.", status: 409 };
          if (!isSeller) return { error: "Only the seller can add payment instructions.", status: 403 };
          if (!["accepted", "awaiting_payment"].includes(o.status))
            return { error: "Accept the order before adding payment instructions.", status: 409 };
          o.paymentInstructions = str(body.paymentInstructions, 2000); o.updatedAt = now();
          notify(db, o.buyerId, "Payment instructions added", `The seller added payment instructions for order ${o.reference}.`, `/orders/${o.id}`, `Payment instructions are ready for your ${o.productName} order.`);
          return { order: publicOrder(o, user.id) };
        }
        const next = body.status as OrderStatus;
        const rule = ORDER_TRANSITIONS[next];
        if (!rule) return { error: "Invalid status.", status: 400 };
        if (rule.actor === "seller" && !isSeller) return { error: "Only the seller can do this.", status: 403 };
        if (rule.actor === "buyer" && o.buyerId !== user.id) return { error: "Only the buyer can do this.", status: 403 };
        if (!rule.from.includes(o.status)) return { error: `Cannot move from ${o.status} to ${next}.`, status: 409 };
        if (isPOD(o) && ["awaiting_payment", "payment_confirmed", "ready_for_collection", "dispatched"].includes(next))
          return { error: "This is a pay-on-delivery order. Agree and confirm the meetup instead — the buyer pays after inspecting.", status: 409 };
        if (isPOD(o) && next === "completed")
          return { error: "Pay-on-delivery orders complete with the buyer's handover code at the meetup.", status: 409 };
        if (next === "accepted" && isPOD(o)) {
          const fee = body.deliveryFee === undefined ? 0 : Number(body.deliveryFee);
          if (!Number.isFinite(fee) || fee < 0 || fee > 100000)
            return { error: "Enter a valid delivery fee in ₦ (0 for a free campus meetup).", status: 400 };
          o.deliveryFee = Math.round(fee);
          o.total = o.unitPrice * o.quantity + o.deliveryFee; // server-side recalculation
          const place = str(body.meetupPlace, 200), time = str(body.meetupTime, 60);
          if (place && time && !Number.isNaN(Date.parse(time)))
            o.meetup = { place, time: new Date(time).toISOString(), proposedBy: user.id,
              buyerConfirmed: false, sellerConfirmed: true };
        }
        if (next === "rejected") o.rejectionReason = str(body.rejectionReason, 500);
        if (next === "awaiting_payment" && o.status === "payment_proof_submitted") {
          o.proofRejectionNote = str(body.proofRejectionNote, 500) || "Seller could not confirm this payment yet. Please check and re-upload your screenshot.";
          o.paymentProof = undefined;
        }
        if (body.paymentInstructions !== undefined && isSeller)
          o.paymentInstructions = str(body.paymentInstructions, 2000);
        o.status = next; o.updatedAt = now();
        o.statusHistory.push({ status: next, at: now(), by: user.id });
        const other = isSeller ? o.buyerId : o.sellerId;
        const titles: Partial<Record<OrderStatus, string>> = {
          accepted: "Order accepted", rejected: "Order rejected", awaiting_payment: "Awaiting payment",
          payment_confirmed: "Payment confirmed by seller", ready_for_collection: "Ready for collection",
          dispatched: "Order dispatched", completed: "Order completed", cancelled: "Order cancelled",
          disputed: "Problem reported on order" };
        if (next === "accepted" && isPOD(o))
          notify(db, o.buyerId, "Order accepted — pay on delivery",
            `Seller accepted order ${o.reference}. Delivery fee: ₦${(o.deliveryFee || 0).toLocaleString("en-NG")}, total to pay at meetup: ₦${o.total.toLocaleString("en-NG")}.${o.meetup ? ` Proposed meetup: ${o.meetup.place}. Confirm it on the order page.` : " Agree a meetup place and time on the order page."}`,
            `/orders/${o.id}`, `Seller accepted your ${o.productName} order. Confirm the meetup to lock it in.`);
        else if (next === "completed") promptReviews(db, o);
        else
          notify(db, other, titles[next] || "Order updated", `Order ${o.reference} (${o.productName}) is now: ${next.replaceAll("_", " ")}.`, `/orders/${o.id}`, `Your ${o.productName} order: ${next.replaceAll("_", " ")}.`);
        return { order: publicOrder(o, user.id) };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result);
    }
    // ---------- pay on delivery: meetup agreement + handover ----------
    if (parts[0] === "orders" && parts[2] === "meetup" && method === "POST") {
      const action = str(body.action, 40);
      const result = await mutate((db) => {
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found", status: 404 };
        if (!isPOD(o)) return { error: "This order is not pay on delivery.", status: 409 };
        const isSeller = o.sellerId === user.id;
        const other = isSeller ? o.buyerId : o.sellerId;
        const bothConfirmed = !!o.meetup?.buyerConfirmed && !!o.meetup?.sellerConfirmed;

        if (action === "propose") {
          if (o.status !== "accepted") return { error: "Meetup can only be agreed after the seller accepts.", status: 409 };
          const place = str(body.place, 200), time = str(body.time, 60);
          if (!place || !time || Number.isNaN(Date.parse(time)))
            return { error: "Enter a meetup place and a valid date/time.", status: 400 };
          o.meetup = { place, time: new Date(time).toISOString(), proposedBy: user.id,
            buyerConfirmed: !isSeller, sellerConfirmed: isSeller };
          o.updatedAt = now();
          notify(db, other, "Meetup proposed",
            `${isSeller ? "Seller" : "Buyer"} proposed meeting at ${place} for order ${o.reference}. Confirm or suggest a change.`,
            `/orders/${o.id}`, `Meetup proposed for your ${o.productName} order. Tap to confirm.`);
          return { order: publicOrder(o, user.id) };
        }
        if (action === "confirm") {
          if (o.status !== "accepted" || !o.meetup)
            return { error: "There is no meetup proposal to confirm yet.", status: 409 };
          if (isSeller) o.meetup.sellerConfirmed = true; else o.meetup.buyerConfirmed = true;
          o.updatedAt = now();
          if (o.meetup.buyerConfirmed && o.meetup.sellerConfirmed) {
            o.meetup.confirmedAt = now();
            o.status = "meetup_confirmed";
            o.statusHistory.push({ status: "meetup_confirmed", at: now(), by: user.id,
              note: `Meetup agreed: ${o.meetup.place}` });
            notify(db, o.buyerId, "Meetup confirmed ✓",
              `Meet at ${o.meetup.place}. Inspect the product, pay the seller ₦${o.total.toLocaleString("en-NG")}, then give them your 4-digit handover code from the order page.`,
              `/orders/${o.id}`, "Meetup confirmed. Your handover code is on the order page.");
            notify(db, o.sellerId, "Meetup confirmed ✓",
              `Meet the buyer at ${o.meetup.place}. After they inspect and pay ₦${o.total.toLocaleString("en-NG")}, ask for their 4-digit handover code and enter it to complete the order.`,
              `/orders/${o.id}`, "Meetup confirmed. Enter the buyer's handover code after payment.");
          } else {
            notify(db, other, "Meetup confirmed by " + (isSeller ? "seller" : "buyer"),
              `Please confirm the meetup for order ${o.reference} at ${o.meetup.place} to lock it in.`,
              `/orders/${o.id}`, `Confirm the meetup for your ${o.productName} order.`);
          }
          return { order: publicOrder(o, user.id) };
        }
        if (action === "confirm_receipt") {
          if (isSeller) return { error: "Only the buyer confirms receipt.", status: 403 };
          if (o.status !== "meetup_confirmed") return { error: "Receipt can be confirmed at the meetup.", status: 409 };
          o.buyerReceiptConfirmed = true; o.updatedAt = now();
          if (o.sellerHandoverConfirmed) {
            o.status = "completed";
            o.statusHistory.push({ status: "completed", at: now(), by: user.id, note: "Buyer confirmed receipt" });
            promptReviews(db, o);
          } else {
            notify(db, o.sellerId, "Buyer confirmed receipt",
              `Buyer confirmed receipt for order ${o.reference}. Enter their handover code to complete the order.`,
              `/orders/${o.id}`, "Buyer confirmed receipt — enter the handover code to complete.");
          }
          return { order: publicOrder(o, user.id) };
        }
        if (action === "regenerate_code") {
          if (isSeller) return { error: "Only the buyer can regenerate the handover code.", status: 403 };
          if (o.status !== "meetup_confirmed") return { error: "No active handover code.", status: 409 };
          o.handoverCodeVersion = (o.handoverCodeVersion || 0) + 1;
          o.handoverAttempts = 0; o.handoverLocked = false; o.updatedAt = now();
          return { order: publicOrder(o, user.id) };
        }
        if (action === "cancel") {
          const reason = str(body.reason, 500);
          if (!["accepted", "meetup_confirmed"].includes(o.status))
            return { error: "This order cannot be cancelled now.", status: 409 };
          if (bothConfirmed && !reason)
            return { error: "Both sides confirmed this meetup, so a cancellation reason is required.", status: 400 };
          o.status = "cancelled"; o.cancellationReason = reason || undefined;
          o.cancelledBy = user.id; o.cancelledAfterConfirm = bothConfirmed; o.updatedAt = now();
          o.statusHistory.push({ status: "cancelled", at: now(), by: user.id, note: reason || undefined });
          notify(db, other, "Order cancelled",
            `Order ${o.reference} was cancelled by the ${isSeller ? "seller" : "buyer"}.${reason ? ` Reason: ${reason}` : ""} No payment was made through VibeMarket.`,
            `/orders/${o.id}`, `Your ${o.productName} order was cancelled.`);
          return { order: publicOrder(o, user.id) };
        }
        if (action === "report_no_show") {
          if (o.status !== "meetup_confirmed" || !o.meetup)
            return { error: "No-show can only be reported after both sides confirm the meetup.", status: 409 };
          if (Date.parse(o.meetup.time) > Date.now())
            return { error: "The agreed meetup time has not passed yet.", status: 409 };
          const reason = str(body.reason, 500);
          o.noShow = { reportedBy: user.id, against: other, reason: reason || undefined, at: now() };
          o.status = "disputed"; o.disputeReason = `No-show reported by ${isSeller ? "seller" : "buyer"}${reason ? `: ${reason}` : ""}`;
          o.updatedAt = now();
          o.statusHistory.push({ status: "disputed", at: now(), by: user.id, note: o.disputeReason });
          db.reports.push({ id: newId(), reporterId: user.id, targetType: "order", targetId: o.id,
            reason: `Meetup no-show (${isSeller ? "buyer" : "seller"} did not show up)`,
            details: reason || undefined, status: "open", createdAt: now() });
          notify(db, other, "No-show reported",
            `The ${isSeller ? "seller" : "buyer"} reported that you did not show up for order ${o.reference}. Admin will review. Repeated no-shows affect your reliability on VibeMarket.`,
            `/orders/${o.id}`, "A no-show was reported on your order.");
          return { order: publicOrder(o, user.id) };
        }
        if (action === "report_not_as_described") {
          if (isSeller) return { error: "Only the buyer can report this.", status: 403 };
          if (o.status !== "meetup_confirmed")
            return { error: "This can be reported at the meetup, before you pay.", status: 409 };
          const reason = str(body.reason, 500) || "Product not as described at meetup";
          o.status = "disputed"; o.disputeReason = reason; o.updatedAt = now();
          o.statusHistory.push({ status: "disputed", at: now(), by: user.id, note: reason });
          db.reports.push({ id: newId(), reporterId: user.id, targetType: "order", targetId: o.id,
            reason: "Product not as described at meetup", details: reason, status: "open", createdAt: now() });
          notify(db, o.sellerId, "Buyer reported a problem at meetup",
            `Buyer says the product was not as described for order ${o.reference}. No payment should be made. Admin will review.`,
            `/orders/${o.id}`, "Buyer reported the product was not as described.");
          return { order: publicOrder(o, user.id) };
        }
        return { error: "Unknown meetup action.", status: 400 };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result);
    }
    if (parts[0] === "orders" && parts[2] === "handover" && method === "POST") {
      const code = str(body.code, 10).replace(/\s/g, "");
      const result = await mutate((db) => {
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found", status: 404 };
        if (o.sellerId !== user.id) return { error: "Only the seller enters the handover code.", status: 403 };
        if (!isPOD(o) || o.status !== "meetup_confirmed")
          return { error: "Handover code can only be entered after both sides confirm the meetup.", status: 409 };
        if (o.handoverLocked)
          return { error: "Too many wrong code attempts. Ask the buyer to regenerate the code on their order page.", status: 429 };
        if (!/^\d{4}$/.test(code) || code !== handoverCode(o)) {
          o.handoverAttempts = (o.handoverAttempts || 0) + 1;
          if (o.handoverAttempts >= 5) o.handoverLocked = true;
          o.updatedAt = now();
          const left = Math.max(0, 5 - o.handoverAttempts);
          return { error: o.handoverLocked
            ? "Too many wrong attempts. Ask the buyer to regenerate the code."
            : `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`, status: 400 };
        }
        o.sellerHandoverConfirmed = true; o.updatedAt = now();
        if (o.buyerReceiptConfirmed) {
          o.status = "completed";
          o.statusHistory.push({ status: "completed", at: now(), by: user.id, note: "Handover code confirmed" });
          promptReviews(db, o);
        } else {
          notify(db, o.buyerId, "Seller confirmed handover",
            `Seller entered your handover code for order ${o.reference}. Tap "I received my order" to finish.`,
            `/orders/${o.id}`, "Confirm receipt to complete your order.");
        }
        return { order: publicOrder(o, user.id) };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result);
    }
    // Buyer -> seller verified-order review (blind until both submit / 7 days)
    if (parts[0] === "orders" && parts[2] === "review" && (method === "POST" || method === "PATCH")) {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return err("Rating must be 1–5 stars.");
      const result = await mutate((db) => {
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found", status: 404 };
        if (o.buyerId !== user.id) return { error: "Only the buyer can review the seller for this order.", status: 403 };
        if (o.status !== "completed") return { error: "You can review after the order is completed.", status: 409 };
        const existing = db.reviews.find((r) => r.orderId === o.id && r.kind !== "customer");
        if (method === "POST" && existing) return { error: "You already reviewed this order.", status: 409 };
        if (method === "PATCH") {
          if (!existing) return { error: "No review to edit yet.", status: 404 };
          if (orderReviewsRevealed(db, o))
            return { error: "Reviews cannot be edited after they are revealed.", status: 409 };
          existing.rating = rating; existing.text = str(body.text, 1000);
          existing.updatedAt = now(); existing.editCount = (existing.editCount || 0) + 1;
          return { review: publicReview(db, existing), revealed: false, edited: true };
        }
        const review = { id: newId(), orderId: o.id, productId: o.productId, storeId: o.storeId,
          buyerId: user.id, buyerName: user.name, rating, text: str(body.text, 1000),
          kind: "verified_order" as const, blind: true, createdAt: now() };
        db.reviews.push(review);
        const revealed = orderReviewsRevealed(db, o);
        if (revealed) revealOrderReviews(db, o);
        return { review: publicReview(db, review), revealed };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, method === "POST" ? 201 : 200);
    }
    // Seller -> buyer review (blind until both submit / 7 days)
    if (parts[0] === "orders" && parts[2] === "buyer-review" && (method === "POST" || method === "PATCH")) {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return err("Rating must be 1–5 stars.");
      const tags = Array.isArray(body.tags)
        ? [...new Set(body.tags.filter((t: unknown) => (BUYER_REVIEW_TAGS as readonly string[]).includes(t as string)))].slice(0, 4) as string[]
        : [];
      const result = await mutate((db) => {
        db.buyerReviews = db.buyerReviews || [];
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found", status: 404 };
        if (o.sellerId !== user.id) return { error: "Only the seller of this order can review the buyer.", status: 403 };
        if (o.status !== "completed")
          return { error: "You can review the buyer after the order is completed. Cancelled or disputed orders use no-show reporting instead.", status: 409 };
        const existing = buyerReviewFor(db, o.id);
        if (method === "POST" && existing) return { error: "You already reviewed this buyer for this order.", status: 409 };
        if (method === "PATCH") {
          if (!existing) return { error: "No review to edit yet.", status: 404 };
          if (orderReviewsRevealed(db, o))
            return { error: "Reviews cannot be edited after they are revealed.", status: 409 };
          existing.rating = rating; existing.text = str(body.text, 1000); existing.tags = tags;
          existing.updatedAt = now(); existing.editCount = (existing.editCount || 0) + 1;
          return { review: publicBuyerReview(db, existing), revealed: false, edited: true };
        }
        const review = { id: newId(), orderId: o.id, storeId: o.storeId,
          sellerId: user.id, sellerName: user.name, buyerId: o.buyerId, buyerName: o.buyerName,
          rating, text: str(body.text, 1000), tags, createdAt: now() };
        db.buyerReviews.push(review);
        const revealed = orderReviewsRevealed(db, o);
        if (revealed) revealOrderReviews(db, o);
        return { review: publicBuyerReview(db, review), revealed };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, method === "POST" ? 201 : 200);
    }
    // Reviews about me as a buyer (revealed only; blind ones never leak)
    if (route === "me/buyer-reviews" && method === "GET") {
      await sweepReviewReveals();
      const db = await readDB();
      const mine = (db.buyerReviews || []).filter((r) => r.buyerId === user.id
        && isBuyerReviewRevealed(db, r))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ok({ buyerRating: buyerRating(db, user.id),
        reliability: reliability(db, user.id),
        reviews: mine.map((r) => publicBuyerReview(db, r)) });
    }

    // ---------- payment proof (private to buyer + order seller) ----------
    if (parts[0] === "orders" && parts[2] === "payment-proof" && method === "POST") {
      const img = validImages([body.imageDataUrl], 1);
      if (!img?.length) return err("Upload a payment screenshot image (compressed, max ~450KB).");
      const result = await mutate((db) => {
        const o = db.orders.find((x) => x.id === parts[1]);
        if (!o || o.buyerId !== user.id) return { error: "Order not found", status: 404 };
        if (isPOD(o)) return { error: "This is a pay-on-delivery order — you pay at the meetup after inspecting, so no screenshot is needed.", status: 409 };
        if (!["accepted", "awaiting_payment"].includes(o.status))
          return { error: "You can upload payment proof after the seller accepts your order.", status: 409 };
        o.paymentProof = { dataUrl: img[0], uploadedAt: now() };
        o.proofRejectionNote = undefined;
        o.status = "payment_proof_submitted"; o.updatedAt = now();
        o.statusHistory.push({ status: "payment_proof_submitted", at: now(), by: user.id });
        notify(db, o.sellerId, "Payment screenshot uploaded",
          `Buyer uploaded payment proof for order ${o.reference}. Check your bank account, then confirm.`, `/orders/${o.id}`,
          `Payment proof uploaded for ${o.productName}. Check your bank, then confirm.`);
        return { order: { ...o, paymentProof: { uploadedAt: o.paymentProof.uploadedAt, dataUrl: "" } } };
        // NOTE: uploading proof NEVER auto-confirms payment. Only the seller confirms.
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result);
    }

    // ---------- in-app messaging (buyer initiates; seller only replies) ----------
    if (route === "conversations" && method === "POST") {
      const gate = requireVerifiedEmail(user, "message sellers"); if (gate) return gate;
      // Seller cannot initiate: creator must not be the store owner, and a seller
      // account may only start a chat as a buyer of someone else's product/store.
      const result = await mutate((db) => {
        let store = body.storeId ? db.stores.find((s) => s.id === body.storeId) : undefined;
        const product = body.productId ? db.products.find((x) => x.id === body.productId) : undefined;
        if (product) store = db.stores.find((s) => s.id === product.storeId);
        const order = body.orderId ? db.orders.find((x) => x.id === body.orderId) : undefined;
        if (order) {
          if (order.buyerId !== user.id) return { error: "Only the buyer can start a conversation about this order. Sellers can reply once the buyer messages.", status: 403 };
          store = db.stores.find((s) => s.id === order.storeId);
        }
        if (!store) return { error: "Store not found", status: 404 };
        if (store.ownerId === user.id)
          return { error: "Sellers cannot start a conversation. You can reply when a buyer messages you.", status: 403 };
        let conv = db.conversations.find((c) => c.buyerId === user.id && c.storeId === store!.id &&
          (body.orderId ? c.orderId === body.orderId : !c.orderId) &&
          (body.productId ? c.productId === body.productId : true));
        if (!conv) {
          conv = { id: newId(), buyerId: user.id, sellerId: store.ownerId, storeId: store.id,
            productId: product?.id, orderId: order?.id, createdAt: now(), lastMessageAt: now() };
          db.conversations.push(conv);
        }
        if (str(body.text, 2000)) {
          db.messages.push({ id: newId(), conversationId: conv.id, senderId: user.id,
            text: str(body.text, 2000), isRead: false, createdAt: now() });
          conv.lastMessageAt = now();
          notify(db, store.ownerId, "New message", `${user.name} messaged ${store.name}.`, `/messages/${conv.id}`, `You have a new message for ${store.name}.`);
        }
        return { conversation: conv };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, 201);
    }
    if (route === "conversations" && method === "GET") {
      await sweepReviewReveals();
      const db = await readDB();
      const list = db.conversations.filter((c) => c.buyerId === user.id || c.sellerId === user.id)
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
      return ok({ conversations: list.map((c) => {
        const msgs = db.messages.filter((m) => m.conversationId === c.id);
        const other = db.users.find((u) => u.id === (c.buyerId === user.id ? c.sellerId : c.buyerId));
        return { ...c, storeName: db.stores.find((s) => s.id === c.storeId)?.name || "",
          productName: c.productId ? db.products.find((p) => p.id === c.productId)?.name : undefined,
          otherName: other?.name || "User", isBuyer: c.buyerId === user.id,
          // Seller-facing only: who is this buyer?
          buyerRating: c.sellerId === user.id ? buyerRating(db, c.buyerId) : undefined,
          lastMessage: msgs[msgs.length - 1]?.text || "",
          unread: msgs.filter((m) => !m.isRead && m.senderId !== user.id).length };
      }) });
    }
    if (parts[0] === "conversations" && parts.length === 2 && method === "GET") {
      await sweepReviewReveals();
      const db = await readDB();
      const c = db.conversations.find((x) => x.id === parts[1]);
      if (!c || (c.buyerId !== user.id && c.sellerId !== user.id)) return err("Conversation not found", 404);
      return ok({ conversation: { ...c, storeName: db.stores.find((s) => s.id === c.storeId)?.name || "",
          productName: c.productId ? db.products.find((p) => p.id === c.productId)?.name : undefined,
          otherName: db.users.find((u) => u.id === (c.buyerId === user.id ? c.sellerId : c.buyerId))?.name || "User",
          isBuyer: c.buyerId === user.id,
          buyerRating: c.sellerId === user.id ? buyerRating(db, c.buyerId) : undefined,
          buyerReliability: c.sellerId === user.id ? reliability(db, c.buyerId) : undefined },
        messages: db.messages.filter((m) => m.conversationId === c.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) });
    }
    if (parts[0] === "conversations" && parts[2] === "messages" && method === "POST") {
      const text = str(body.text, 2000);
      const img = body.imageDataUrl ? validImages([body.imageDataUrl], 1) : [];
      if (!text && !img?.length) return err("Write a message first.");
      if (img === null) return err("Image is too large.");
      const result = await mutate((db) => {
        const c = db.conversations.find((x) => x.id === parts[1]);
        if (!c || (c.buyerId !== user.id && c.sellerId !== user.id)) return { error: "Conversation not found", status: 404 };
        const msg = { id: newId(), conversationId: c.id, senderId: user.id, text,
          imageDataUrl: img?.[0], isRead: false, createdAt: now() };
        db.messages.push(msg); c.lastMessageAt = now();
        const other = c.buyerId === user.id ? c.sellerId : c.buyerId;
        notify(db, other, "New message", `${user.name}: ${text.slice(0, 80) || "sent an image"}`, `/messages/${c.id}`, "You have a new message on VibeMarket.");
        return { message: msg };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, 201);
    }
    if (parts[0] === "conversations" && parts[2] === "read" && method === "POST") {
      await mutate((db) => { for (const m of db.messages)
        if (m.conversationId === parts[1] && m.senderId !== user.id) m.isRead = true; });
      return ok({ ok: true });
    }


    // ---------- admin (full_admin / sub_admin, server-enforced) ----------
    if (parts[0] === "admin") {
      const audit = (db: DB, action: string, targetType: string, targetId: string, reason?: string) =>
        db.auditLog.push({ id: newId(), actorId: user.id, actorName: user.name,
          actorRole: user.adminRole || "user", action, targetType, targetId, reason, createdAt: now() });

      if (route === "admin/claim" && method === "POST") {
        if (user.email !== FULL_ADMIN_EMAIL) return err("This claim is only for the designated admin email.", 403);
        const expected = process.env.ADMIN_CLAIM_CODE_HASH || "";
        if (!expected) return err("Admin claim is not configured.", 503);
        const result = await mutate((db) => {
          if (db.settings.adminClaimUsed) return { error: "Admin access has already been claimed. The claim code is disabled.", status: 409 };
          const given = sha256(str(body.code, 200));
          if (given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected)))
            return { error: "Incorrect claim code.", status: 403 };
          const u = db.users.find((x) => x.id === user.id)!;
          u.adminRole = "full_admin";
          db.settings.adminClaimUsed = true; // one-time: code can never be reused
          audit(db, "admin.claim", "user", u.id, "Full admin claimed via one-time code");
          return { ok: true, adminRole: "full_admin" };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }

      if (!user.adminRole) return err("Admin access required.", 403);
      const isFull = user.adminRole === "full_admin";
      const fullOnly = () => isFull ? null : err("Only the full admin can do this.", 403);

      if (route === "admin/stats" && method === "GET") {
        const db = await readDB();
        const byStatus: Record<string, number> = {};
        for (const o of db.orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
        return ok({ stats: { users: db.users.length, sellers: db.users.filter((u) => u.role === "seller").length,
          stores: db.stores.length, products: db.products.length, orders: db.orders.length, ordersByStatus: byStatus,
          openReports: db.reports.filter((r) => r.status === "open").length,
          pendingVerification: db.verificationSubmissions.filter((v) => v.status === "pending").length,
          conversations: db.conversations.length,
          unverifiedUsers: db.users.filter((u) => !isEmailVerified(u)).length },
          adminRole: user.adminRole, emailSendingConfigured: emailVerificationEnabled() });
      }
      if (route === "admin/reports" && method === "GET") {
        const db = await readDB();
        return ok({ reports: db.reports.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => ({
          ...r, reporterName: db.users.find((u) => u.id === r.reporterId)?.name || "",
          targetName: r.targetType === "product" ? db.products.find((x) => x.id === r.targetId)?.name
            : r.targetType === "store" ? db.stores.find((x) => x.id === r.targetId)?.name
            : db.orders.find((x) => x.id === r.targetId)?.reference })) });
      }
      if (parts[1] === "reports" && parts.length === 3 && method === "PATCH") {
        const result = await mutate((db) => {
          const r = db.reports.find((x) => x.id === parts[2]);
          if (!r) return { error: "Report not found", status: 404 };
          r.status = "reviewed";
          if (body.action === "remove_listing" && r.targetType === "product") {
            db.products = db.products.filter((x) => x.id !== r.targetId);
            audit(db, "listing.remove", "product", r.targetId, `Via report ${r.id}: ${r.reason}`);
          }
          if (body.action === "hide_listing" && r.targetType === "product") {
            const prod = db.products.find((x) => x.id === r.targetId);
            if (prod) prod.isAvailable = false;
            audit(db, "listing.hide", "product", r.targetId, `Via report ${r.id}: ${r.reason}`);
          }
          audit(db, "report.resolve", "report", r.id, str(body.reason, 500) || r.reason);
          return { ok: true };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (route === "admin/users" && method === "GET") {
        const db = await readDB();
        return ok({ users: db.users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role,
          emailVerified: isEmailVerified(u),
          adminRole: u.adminRole || null, isSuspended: !!u.isSuspended, warnings: u.warnings || 0,
          campusId: u.campusId, createdAt: u.createdAt, reliability: reliability(db, u.id),
          storeName: db.stores.find((s) => s.ownerId === u.id)?.name || "" })) });
      }
      if (parts[1] === "users" && parts.length === 3 && method === "PATCH") {
        const action = str(body.action, 40);
        if (["promote_sub", "demote", "reset_password"].includes(action)) { const e = fullOnly(); if (e) return e; }
        const result = await mutate((db) => {
          const t = db.users.find((x) => x.id === parts[2]);
          if (!t) return { error: "User not found", status: 404 };
          if (t.adminRole === "full_admin" && t.id !== user.id)
            return { error: "The full admin account cannot be modified by others.", status: 403 };
          if (!isFull && t.adminRole) return { error: "Sub admins cannot modify admin accounts.", status: 403 };
          if (action === "suspend") { t.isSuspended = true; t.suspensionReason = str(body.reason, 500); }
          else if (action === "unsuspend") { t.isSuspended = false; t.suspensionReason = undefined; }
          else if (action === "warn") { t.warnings = (t.warnings || 0) + 1;
            notify(db, t.id, "Warning from VibeMarket moderation", str(body.reason, 500) || "Please follow marketplace rules."); }
          else if (action === "promote_sub") { if (t.adminRole === "full_admin") return { error: "Already full admin.", status: 409 }; t.adminRole = "sub_admin"; }
          else if (action === "demote") { if (t.id === user.id) return { error: "You cannot demote yourself.", status: 403 }; t.adminRole = undefined; }
          else if (action === "reset_password") {
            if (t.adminRole !== "sub_admin") return { error: "Password reset here is only for sub-admin accounts.", status: 400 };
            if (String(body.newPassword || "").length < 10) return { error: "New password must be at least 10 characters.", status: 400 };
            t.passwordHash = hashPassword(String(body.newPassword));
          } else return { error: "Unknown action.", status: 400 };
          audit(db, `user.${action}`, "user", t.id, str(body.reason, 500));
          return { ok: true };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (parts[1] === "users" && parts.length === 3 && method === "DELETE") {
        const e = fullOnly(); if (e) return e;
        const result = await mutate((db) => {
          const t = db.users.find((x) => x.id === parts[2]);
          if (!t) return { error: "User not found", status: 404 };
          if (t.id === user.id || t.adminRole === "full_admin") return { error: "This account cannot be deleted.", status: 403 };
          db.users = db.users.filter((x) => x.id !== t.id);
          audit(db, "user.delete", "user", t.id, str(body.reason, 500));
          return { ok: true };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (route === "admin/listings" && method === "GET") {
        const db = await readDB();
        return ok({ products: db.products.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((p) => enrichProduct(db, p)) });
      }
      if (parts[1] === "listings" && parts.length === 3 && method === "DELETE") {
        await mutate((db) => { db.products = db.products.filter((x) => x.id !== parts[2]);
          audit(db, "listing.remove", "product", parts[2], str(body.reason, 500)); });
        return ok({ ok: true });
      }
      if (parts[1] === "listings" && parts.length === 3 && method === "PATCH") {
        await mutate((db) => { const p = db.products.find((x) => x.id === parts[2]);
          if (p) p.isAvailable = body.action !== "hide";
          audit(db, body.action === "hide" ? "listing.hide" : "listing.unhide", "product", parts[2], str(body.reason, 500)); });
        return ok({ ok: true });
      }
      if (route === "admin/stores" && method === "GET") {
        const db = await readDB();
        return ok({ founding: foundingSummary(db),
          stores: db.stores.map((s) => ({ ...s, productCount: db.products.filter((p) => p.storeId === s.id).length,
            founding: isFoundingStore(db, s), foundingRank: foundingRank(db, s.id), featured: !!s.featured,
            ownerName: db.users.find((u) => u.id === s.ownerId)?.name || "" }))
            .sort((a, b) => (a.foundingRank || 9999) - (b.foundingRank || 9999)) });
      }
      if (parts[1] === "stores" && parts.length === 3 && method === "PATCH") {
        const e = fullOnly(); if (e) return e;
        const action = str(body.action, 30);
        const result = await mutate((db) => {
          const st = db.stores.find((x) => x.id === parts[2]);
          if (!st) return { error: "Store not found", status: 404 };
          if (action === "grant_founding") st.foundingOverride = true;
          else if (action === "revoke_founding") st.foundingOverride = false;
          else if (action === "reset_founding") st.foundingOverride = undefined;
          else if (action === "feature") { st.featured = true; st.featuredAt = now(); }
          else if (action === "unfeature") { st.featured = false; st.featuredAt = undefined; }
          else return { error: "Unknown action.", status: 400 };
          st.updatedAt = now();
          audit(db, `store.${action}`, "store", st.id, str(body.reason, 500) || st.name);
          return { ok: true, founding: isFoundingStore(db, st), featured: !!st.featured };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (parts[1] === "stores" && parts.length === 3 && method === "DELETE") {
        const e = fullOnly(); if (e) return e;
        await mutate((db) => { db.stores = db.stores.filter((x) => x.id !== parts[2]);
          db.products = db.products.filter((x) => x.storeId !== parts[2]);
          audit(db, "store.remove", "store", parts[2], str(body.reason, 500)); });
        return ok({ ok: true });
      }
      if (route === "admin/verification" && method === "GET") {
        const db = await readDB();
        return ok({ submissions: db.verificationSubmissions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((v) => ({ ...v, userName: db.users.find((u) => u.id === v.userId)?.name || "",
            storeName: db.stores.find((s) => s.id === v.storeId)?.name || "" })) });
      }
      if (parts[1] === "verification" && parts.length === 3 && method === "PATCH") {
        if (!["approved", "rejected"].includes(body.status)) return err("Status must be approved or rejected.");
        const result = await mutate((db) => {
          const v = db.verificationSubmissions.find((x) => x.id === parts[2]);
          if (!v) return { error: "Submission not found", status: 404 };
          v.status = body.status;
          const store = db.stores.find((s) => s.id === v.storeId) || db.stores.find((s) => s.ownerId === v.userId);
          // The ONLY path to a verified badge: admin approval here.
          if (store) store.verified = body.status === "approved";
          notify(db, v.userId, body.status === "approved" ? "Your store is now verified ✓" : "Verification not approved",
            body.status === "approved" ? "Your verified badge now shows on your storefront and listings."
              : "Your verification submission was not approved. Your store keeps working normally.",
            "/sell/verification",
            body.status === "approved" ? "Your verified badge is now live on your store." : "Open VibeMarket to see the update.");
          audit(db, `verification.${body.status}`, "verification", v.id, str(body.reason, 500));
          return { ok: true };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (route === "admin/orders" && method === "GET") {
        const db = await readDB();
        let list = db.orders.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (q.get("status")) list = list.filter((o) => o.status === q.get("status"));
        return ok({ orders: list.map((o) => ({ ...publicOrder(o, user.id), paymentProof: o.paymentProof ? { uploadedAt: o.paymentProof.uploadedAt, dataUrl: "" } : undefined,
          storeName: db.stores.find((s) => s.id === o.storeId)?.name || "" })) });
      }
      if (route === "admin/reviews" && method === "GET") {
        await sweepReviewReveals();
        const db = await readDB();
        const sellerReviews = db.reviews.map((r) => ({ ...publicReview(db, r),
          direction: "buyer_to_seller" as const,
          blind: !!r.blind && !isReviewVisible(db, r),
          storeName: db.stores.find((s) => s.id === r.storeId)?.name || "",
          productName: r.productId ? db.products.find((p) => p.id === r.productId)?.name : undefined }));
        const buyerReviews = (db.buyerReviews || []).map((r) => ({ ...publicBuyerReview(db, r),
          direction: "seller_to_buyer" as const,
          blind: !isBuyerReviewRevealed(db, r),
          productName: db.orders.find((o) => o.id === r.orderId)?.productName }));
        return ok({ reviews: [...sellerReviews, ...buyerReviews]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
      }
      if (parts[1] === "reviews" && parts.length === 3 && method === "DELETE") {
        const result = await mutate((db) => {
          const r = db.reviews.find((x) => x.id === parts[2]);
          if (r) {
            db.reviews = db.reviews.filter((x) => x.id !== r.id);
            audit(db, "review.remove", "review", r.id, str(body.reason, 500) || `${r.kind || "verified_order"} review, ${r.rating} stars`);
            return { ok: true };
          }
          const br = (db.buyerReviews || []).find((x) => x.id === parts[2]);
          if (br) {
            db.buyerReviews = db.buyerReviews.filter((x) => x.id !== br.id);
            audit(db, "review.remove", "buyer_review", br.id, str(body.reason, 500) || `seller-to-buyer review, ${br.rating} stars`);
            return { ok: true };
          }
          return { error: "Review not found", status: 404 };
        });
        if ("error" in result) return err(result.error as string, result.status as number);
        return ok(result);
      }
      if (route === "admin/analytics" && method === "GET") {
        const e = fullOnly(); if (e) return e; // full admin only
        // Lazy weekly trigger: opening Analytics sends any due seller
        // digests/nudges (deduped per seller), so no cron infra is needed.
        // A CRON_SECRET-protected endpoint also exists for external cron.
        const pre = await readDB();
        const lastRun = pre.settings?.lastDigestRunAt;
        if (!lastRun || Date.now() - Date.parse(lastRun) >= 7 * 86_400_000)
          await runSellerDigests().catch(() => {});
        const db = await readDB();
        const events = db.analyticsEvents || [];
        const dayMs = 86400_000;
        const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10);
        const today = dayStr(Date.now());
        const since = (days: number) => dayStr(Date.now() - (days - 1) * dayMs);
        const inRange = (days: number) => events.filter((ev) => ev.day >= since(days));
        const visitors = (list: typeof events) => new Set(list.map((ev) => ev.visitorHash)).size;
        const daily = Array.from({ length: 30 }, (_, i) => {
          const day = dayStr(Date.now() - (29 - i) * dayMs);
          const list = events.filter((ev) => ev.day === day);
          return { day, pageViews: list.length, visitors: visitors(list) };
        });
        const top = (items: (string | undefined)[], n = 8) => {
          const counts = new Map<string, number>();
          for (const i of items) if (i) counts.set(i, (counts.get(i) || 0) + 1);
          return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
            .map(([name, count]) => ({ name, count }));
        };
        const orders30 = db.orders.filter((o) => o.createdAt.slice(0, 10) >= since(30));
        const completed30 = orders30.filter((o) => o.status === "completed");
        const byStatus: Record<string, number> = {};
        for (const o of db.orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
        const productName = (id?: string) => db.products.find((p) => p.id === id)?.name;
        const storeName = (id?: string) => db.stores.find((s) => s.id === id)?.name;
        const campusName = (id?: string) => db.campuses.find((c) => c.id === id)?.shortName || id;
        const activeSellerIds = new Set<string>();
        for (const p of db.products) if (p.createdAt.slice(0, 10) >= since(30)) activeSellerIds.add(p.sellerId);
        for (const o of orders30) activeSellerIds.add(o.sellerId);
        for (const m of db.messages) if (m.createdAt.slice(0, 10) >= since(30)) activeSellerIds.add(m.senderId);
        return ok({ analytics: {
          traffic: {
            today: { pageViews: events.filter((ev) => ev.day === today).length,
              visitors: visitors(events.filter((ev) => ev.day === today)) },
            last7: { pageViews: inRange(7).length, visitors: visitors(inRange(7)) },
            last30: { pageViews: inRange(30).length, visitors: visitors(inRange(30)) },
            daily,
            referrers: top(inRange(30).map((ev) => ev.referrerType)),
            pageTypes: top(inRange(30).map((ev) => ev.pathType)),
          },
          growth: {
            signups7: db.users.filter((u) => u.createdAt.slice(0, 10) >= since(7)).length,
            signups30: db.users.filter((u) => u.createdAt.slice(0, 10) >= since(30)).length,
            newStores30: db.stores.filter((s) => s.createdAt.slice(0, 10) >= since(30)).length,
            newProducts30: db.products.filter((p) => p.createdAt.slice(0, 10) >= since(30)).length,
            totalUsers: db.users.length, totalStores: db.stores.length, totalProducts: db.products.length,
            activeSellers30: [...activeSellerIds].filter((id) => db.stores.some((s) => s.ownerId === id)).length,
          },
          orders: {
            total: db.orders.length, last30: orders30.length, byStatus,
            completed30: completed30.length,
            completionRate30: orders30.length ? Math.round((completed30.length / orders30.length) * 100) : null,
            completedOrderValue30: completed30.reduce((a, o) => a + o.total, 0),
            payOnDelivery30: orders30.filter((o) => o.paymentMethod === "pay_on_delivery").length,
            payBefore30: orders30.filter((o) => o.paymentMethod !== "pay_on_delivery").length,
          },
          funnel30: {
            pageViews: inRange(30).length,
            productViews: inRange(30).filter((ev) => ev.pathType === "product").length,
            orders: orders30.length, completed: completed30.length,
          },
          topProducts: top(inRange(30).map((ev) => productName(ev.productId))),
          topStores: top(inRange(30).map((ev) => storeName(ev.storeId))),
          topSearches: top(inRange(30).map((ev) => ev.search)),
          topCategories: top(inRange(30).map((ev) => ev.category)),
          topCampuses: top(inRange(30).map((ev) => ev.campusId ? campusName(ev.campusId) : undefined)),
          trust: {
            openReports: db.reports.filter((r) => r.status === "open").length,
            disputedOrders: db.orders.filter((o) => o.status === "disputed").length,
            noShows: db.orders.filter((o) => o.noShow).length,
            verifiedReviews: db.reviews.filter((r) => r.kind !== "customer").length,
            customerReviews: db.reviews.filter((r) => r.kind === "customer").length,
            buyerReviews: (db.buyerReviews || []).length,
            blindReviews: db.reviews.filter((r) => r.blind && !isReviewVisible(db, r)).length
              + (db.buyerReviews || []).filter((r) => !isBuyerReviewRevealed(db, r)).length,
          },
          note: "Visitors are counted with a daily-rotating anonymous hash. No IP addresses are stored and private pages are never tracked. Completed order value is the value of orders completed on VibeMarket, not platform revenue — money never touches the platform.",
        } });
      }
      if (route === "admin/digest/send" && method === "POST") {
        const e = fullOnly(); if (e) return e;
        const result = await runSellerDigests({ force: body.force === true });
        await mutate((db) => audit(db, "digest.send", "platform", "seller-digest",
          `${result.digestsSent} digests, ${result.nudgesSent} inactivity nudges, ${result.emailsSent} emails${body.force ? " (forced)" : ""}`));
        return ok({ ok: true, ...result });
      }
      if (route === "admin/backup" && method === "GET") {
        const e = fullOnly(); if (e) return e;
        const db = await readDB();
        const exp = buildBackupExport(db, now());
        return ok({ backup: { counts: exp.meta.counts, lastBackupAt: db.settings?.lastBackupAt || null,
          lastDigestRunAt: db.settings?.lastDigestRunAt || null,
          storageBytes: estimateDbBytes(db), founding: foundingSummary(db) } });
      }
      if (route === "admin/backup/export" && method === "GET") {
        const e = fullOnly(); if (e) return e;
        const format = q.get("format") || "json";
        const kind = q.get("kind") || "users";
        if (format === "csv" && !["users", "stores", "products", "orders"].includes(kind))
          return err("CSV kind must be users, stores, products or orders.");
        if (!["json", "csv"].includes(format)) return err("Format must be json or csv.");
        const stamp = now();
        const db = await mutate((db2) => {
          db2.settings = db2.settings || {};
          db2.settings.lastBackupAt = stamp;
          audit(db2, "backup.export", "platform", format === "csv" ? `csv:${kind}` : "json",
            "Full data export downloaded (secrets excluded)");
          return db2;
        });
        const datePart = stamp.slice(0, 10);
        if (format === "csv") {
          return new NextResponse(backupCsv(db, kind as any), { status: 200, headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="vibemarket-${kind}-${datePart}.csv"` } });
        }
        return new NextResponse(JSON.stringify(buildBackupExport(db, stamp), null, 2),
          { status: 200, headers: { "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="vibemarket-backup-${datePart}.json"` } });
      }
      if (route === "admin/audit" && method === "GET") {
        const db = await readDB();
        return ok({ auditLog: db.auditLog.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200) });
      }
      return err("Not found", 404);
    }

    // ---------- customer review via shareable link ----------
    if (parts[0] === "review-store" && parts.length === 2 && method === "POST") {
      const gate = requireVerifiedEmail(user, "leave a review"); if (gate) return gate;
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return err("Rating must be 1–5 stars.");
      const result = await mutate((db) => {
        const store = db.stores.find((s) => s.slug === parts[1]);
        if (!store) return { error: "Store not found", status: 404 };
        if (store.ownerId === user.id) return { error: "You cannot review your own store.", status: 403 };
        const existing = db.reviews.find((r) => r.storeId === store.id &&
          r.buyerId === user.id && r.kind === "customer");
        if (existing) {
          if ((existing.editCount || 0) >= 10)
            return { error: "You have edited this review too many times.", status: 429 };
          existing.rating = rating; existing.text = str(body.text, 1000);
          existing.buyerName = user.name; existing.updatedAt = now();
          existing.editCount = (existing.editCount || 0) + 1;
          return { review: publicReview(db, existing), edited: true };
        }
        const today = now().slice(0, 10);
        const todays = db.reviews.filter((r) => r.buyerId === user.id &&
          r.kind === "customer" && r.createdAt.slice(0, 10) === today).length;
        if (todays >= 5) return { error: "Review limit reached for today. Please try again tomorrow.", status: 429 };
        const review = { id: newId(), storeId: store.id, buyerId: user.id, buyerName: user.name,
          rating, text: str(body.text, 1000), kind: "customer" as const, createdAt: now() };
        db.reviews.push(review);
        notify(db, store.ownerId, "New customer review",
          `${user.name} left a ${rating}-star customer review for ${store.name} via your review link.`,
          `/store/${store.slug}`, `New ${rating}-star review for ${store.name}.`);
        return { review: publicReview(db, review), edited: false };
      });
      if ("error" in result) return err(result.error as string, result.status as number);
      return ok(result, result.edited ? 200 : 201);
    }

    // ---------- notifications / reports / verification ----------
    if (route === "notifications" && method === "GET") {
      const db = await readDB();
      return ok({ notifications: db.notifications.filter((n) => n.userId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100) });
    }
    if (route === "notifications/read" && method === "POST") {
      await mutate((db) => { for (const n of db.notifications)
        if (n.userId === user.id && (!body.id || n.id === body.id)) n.isRead = true; });
      return ok({ ok: true });
    }
    // ---------- web push subscriptions (own devices only) ----------
    if (route === "push/status" && method === "GET") {
      const db = await readDB();
      return ok({ configured: pushConfigured(), publicKey: vapidPublicKey(),
        devices: (db.pushSubscriptions || []).filter((s) => s.userId === user.id).length });
    }
    if (route === "push/subscribe" && method === "POST") {
      const sub = body.subscription || {};
      const endpoint = str(sub.endpoint, 2000);
      const p256dh = str(sub.keys?.p256dh, 500), auth = str(sub.keys?.auth, 500);
      let endpointOk = false;
      try { endpointOk = new URL(endpoint).protocol === "https:"; } catch { endpointOk = false; }
      if (!endpointOk || !p256dh || !auth) return err("Invalid push subscription.");
      const devices = await mutate((db) => {
        db.pushSubscriptions = db.pushSubscriptions || [];
        // An endpoint belongs to exactly one user: re-subscribing moves it.
        db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
        db.pushSubscriptions.push({ id: newId(), userId: user.id, endpoint,
          keys: { p256dh, auth }, userAgent: str(body.userAgent, 200),
          createdAt: now(), updatedAt: now() });
        return db.pushSubscriptions.filter((s) => s.userId === user.id).length;
      });
      return ok({ ok: true, devices }, 201);
    }
    if (route === "push/subscribe" && method === "DELETE") {
      const endpoint = str(body.endpoint, 2000);
      if (!endpoint) return err("Missing subscription endpoint.");
      const devices = await mutate((db) => {
        db.pushSubscriptions = (db.pushSubscriptions || [])
          .filter((s) => !(s.endpoint === endpoint && s.userId === user.id));
        return db.pushSubscriptions.filter((s) => s.userId === user.id).length;
      });
      return ok({ ok: true, devices });
    }
    if (route === "reports" && method === "POST") {
      if (!["product", "store", "order"].includes(body.targetType) || !str(body.reason, 200))
        return err("Choose a reason for your report.");
      await mutate((db) => { db.reports.push({ id: newId(), reporterId: user.id,
        targetType: body.targetType, targetId: str(body.targetId, 100), reason: str(body.reason, 200),
        details: str(body.details, 2000), status: "open", createdAt: now() }); });
      return ok({ ok: true }, 201);
    }
    if (route === "verification" && method === "POST") {
      if (user.role !== "seller") return err("Verification is for sellers.", 403);
      const doc = body.documentDataUrl ? validImages([body.documentDataUrl], 1) : [];
      if (doc === null) return err("Document image is too large.");
      await mutate((db) => { db.verificationSubmissions.push({ id: newId(), userId: user.id,
        storeId: db.stores.find((s) => s.ownerId === user.id)?.id,
        documentType: str(body.documentType, 80) || "Student ID", note: str(body.note, 1000),
        documentDataUrl: doc[0], status: "pending", createdAt: now() }); });
      return ok({ ok: true, status: "pending" }, 201);
    }
    if (route === "verification" && method === "GET") {
      const db = await readDB();
      return ok({ submissions: db.verificationSubmissions.filter((v) => v.userId === user.id)
        .map(({ documentDataUrl: _omit, ...rest }) => rest) });
    }

    return err("Not found", 404);
  } catch (e) {
    console.error(e);
    return err("Something went wrong. Please try again.", 500);
  }
}

async function handler(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const res = await handlerInner(req, ctx);
  after(async () => { await flushPushQueue(); }); // push never blocks the response
  return res;
}
export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;
