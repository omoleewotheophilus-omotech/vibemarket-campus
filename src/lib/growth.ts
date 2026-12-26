import type { DB, Store, User } from "./types";
import { sellerResponse, visibleReviews } from "./trust";

/**
 * Growth features: Founding Seller badge, seller onboarding checklist,
 * weekly seller digest / inactivity nudge stats, and admin backup export.
 * Everything here is derived from real records — no invented numbers.
 */

/* ---------- Founding Seller (first 50 stores) ---------- */
export const FOUNDING_LIMIT = 50;

/** Stores in creation order (oldest first); ties broken by id for stability. */
export const storesByCreation = (db: DB): Store[] =>
  [...db.stores].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

/** 1-based creation rank of a store, or null if unknown. */
export function foundingRank(db: DB, storeId: string): number | null {
  const i = storesByCreation(db).findIndex((s) => s.id === storeId);
  return i < 0 ? null : i + 1;
}

/**
 * Founding = among the first 50 stores ever created, unless an admin
 * revoked it (foundingOverride === false). Admins may also grant founding
 * beyond the first 50 (foundingOverride === true). Revoking does not
 * auto-promote store #51 — the first-50 set is fixed by creation order.
 */
export function isFoundingStore(db: DB, store: Store): boolean {
  if (store.foundingOverride === true) return true;
  if (store.foundingOverride === false) return false;
  const rank = foundingRank(db, store.id);
  return rank !== null && rank <= FOUNDING_LIMIT;
}

export function foundingSummary(db: DB) {
  const ordered = storesByCreation(db);
  const founding = ordered.filter((s) => isFoundingStore(db, s));
  return {
    limit: FOUNDING_LIMIT,
    foundingCount: founding.length,
    spotsRemaining: Math.max(0, FOUNDING_LIMIT - Math.min(ordered.length, FOUNDING_LIMIT)),
    totalStores: ordered.length,
  };
}

/* ---------- Seller onboarding checklist ---------- */
export interface ChecklistStep {
  key: string; label: string; hint: string; done: boolean; href: string; cta: string;
  /** Optional steps can be skipped with "Skip for now" — they never lock progress. */
  optional: boolean; skipped: boolean;
}
/** Steps a seller may skip. Verify-email, create-store and first product are
 *  the real path to selling; everything else is optional polish. */
export const SKIPPABLE_STEPS = ["store_profile", "three_products", "share_link", "notifications"];
export interface OnboardingChecklist {
  steps: ChecklistStep[]; doneCount: number; total: number; percent: number;
  complete: boolean; nextStep: ChecklistStep | null; dismissed: boolean;
}

/**
 * Steps are derived from real state (email verification, store, logo +
 * description, product count, push devices). Only "shared link" and
 * dismissal are stored on the user, because they cannot be derived.
 */
export function onboardingChecklist(
  db: DB, user: User, opts: { emailVerified: boolean; pushDevices: number },
): OnboardingChecklist {
  const store = db.stores.find((s) => s.ownerId === user.id) || null;
  const productCount = db.products.filter((p) => p.sellerId === user.id).length;
  const steps = [
    { key: "verify_email", label: "Verify your email", done: opts.emailVerified,
      hint: "Enter the 6-digit code we sent you so you can create your store and list products.",
      href: "/verify-email", cta: "Verify email" },
    { key: "create_store", label: "Create your store", done: !!store,
      hint: "Give your store a name and campus. It goes live immediately — no approval wait.",
      href: "/sell/store", cta: "Create my store" },
    { key: "store_profile", label: "Add a logo and description",
      done: !!store && !!store.logoUrl && store.description.trim().length >= 10,
      hint: "Stores with a logo and a clear description get trusted and clicked more.",
      href: "/sell/store", cta: "Complete store profile" },
    { key: "first_product", label: "List your first product", done: productCount >= 1,
      hint: "Add a clear photo, price in ₦, and description. It publishes immediately.",
      href: "/sell/products/new", cta: "Add a product" },
    { key: "three_products", label: "List 3 products", done: productCount >= 3,
      hint: `You have ${productCount} product${productCount === 1 ? "" : "s"} listed. Three or more makes your store look real to buyers.`,
      href: "/sell/products/new", cta: "Add more products" },
    { key: "share_link", label: "Share your store or review link",
      done: !!user.onboarding?.sharedLinkAt,
      hint: "Post your store link on WhatsApp Status and send your review link to past customers.",
      href: "/sell", cta: "Get my links" },
    { key: "notifications", label: "Turn on notifications", done: opts.pushDevices > 0,
      hint: "Get a push alert the moment a buyer messages you or places an order.",
      href: "/sell#notifications", cta: "Turn on notifications" },
  ] as ChecklistStep[];
  const skipped = new Set(user.onboarding?.skippedSteps || []);
  for (const step of steps as ChecklistStep[]) {
    step.optional = SKIPPABLE_STEPS.includes(step.key);
    step.skipped = !step.done && skipped.has(step.key);
  }
  const doneCount = steps.filter((s) => s.done).length;
  const resolved = steps.filter((s) => s.done || (s as ChecklistStep).skipped).length;
  return {
    steps, doneCount, total: steps.length,
    percent: Math.round((resolved / steps.length) * 100),
    complete: resolved === steps.length,
    nextStep: steps.find((s) => !s.done && !(s as ChecklistStep).skipped) || null,
    dismissed: !!user.onboarding?.dismissedAt,
  };
}

/* ---------- Weekly seller digest + inactivity nudge ---------- */
export const DIGEST_WINDOW_MS = 7 * 86_400_000;
export const INACTIVITY_MS = 14 * 86_400_000;

export interface SellerDigest {
  sellerId: string; storeId: string; storeName: string; campusId: string;
  productViews: number; storeVisits: number; messages: number;
  orders: number; completedOrders: number; newReviews: number;
  responseLabel: string | null; tip: string; hasActivity: boolean;
}

/** Real last-7-days activity for one seller. Honest zeros included. */
export function sellerDigest(db: DB, sellerId: string, nowMs = Date.now()): SellerDigest | null {
  const store = db.stores.find((s) => s.ownerId === sellerId);
  if (!store) return null;
  const since = nowMs - DIGEST_WINDOW_MS;
  const inWindow = (iso: string) => Date.parse(iso) >= since;
  const myProductIds = new Set(db.products.filter((p) => p.sellerId === sellerId).map((p) => p.id));
  const productViews = db.productViews.filter((v) => myProductIds.has(v.productId) && inWindow(v.createdAt)).length;
  const storeVisits = (db.analyticsEvents || [])
    .filter((e) => e.storeId === store.id && inWindow(e.createdAt)).length;
  const myConvIds = new Set(db.conversations.filter((c) => c.sellerId === sellerId).map((c) => c.id));
  const messages = db.messages
    .filter((m) => myConvIds.has(m.conversationId) && m.senderId !== sellerId && inWindow(m.createdAt)).length;
  const orders = db.orders.filter((o) => o.sellerId === sellerId && inWindow(o.createdAt));
  const newReviews = visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))
    .filter((r) => inWindow(r.createdAt)).length;
  const response = sellerResponse(db, sellerId);
  const productCount = myProductIds.size;

  let tip: string;
  if (productCount < 3) tip = "Add more products — stores with at least 3 listings look real and get more orders.";
  else if (!store.logoUrl || store.description.trim().length < 10)
    tip = "Complete your store profile with a logo and description so buyers trust your store.";
  else if (messages > 0 && !response.label)
    tip = "Reply to buyer messages quickly — fast responses earn you a response-time badge buyers can see.";
  else if (newReviews === 0)
    tip = "Send your review link (Seller Dashboard → Request reviews) to past customers to collect reviews.";
  else tip = "Share your store link on WhatsApp Status today — buyers are browsing your campus.";

  const hasActivity = productViews + storeVisits + messages + orders.length + newReviews > 0;
  return {
    sellerId, storeId: store.id, storeName: store.name, campusId: store.campusId,
    productViews, storeVisits, messages, orders: orders.length,
    completedOrders: orders.filter((o) => o.status === "completed").length,
    newReviews, responseLabel: response.label, tip, hasActivity,
  };
}

export function digestText(d: SellerDigest): { title: string; message: string } {
  const parts = [
    `${d.productViews} product view${d.productViews === 1 ? "" : "s"}`,
    `${d.storeVisits} store visit${d.storeVisits === 1 ? "" : "s"}`,
    `${d.messages} buyer message${d.messages === 1 ? "" : "s"}`,
    `${d.orders} order${d.orders === 1 ? "" : "s"}`,
    `${d.newReviews} new review${d.newReviews === 1 ? "" : "s"}`,
  ];
  const intro = d.hasActivity
    ? `Your last 7 days on VibeMarket: ${parts.join(", ")}.`
    : "Your store had no views, messages or orders in the last 7 days yet.";
  return {
    title: `Your weekly VibeMarket summary — ${d.storeName}`,
    message: `${intro}${d.responseLabel ? ` Buyers see: ${d.responseLabel}.` : ""} Tip: ${d.tip}`,
  };
}

/**
 * Sellers due a digest: has a store, not opted out, and no digest in the
 * last 7 days. Zero-activity sellers still get one (honestly labelled,
 * with a tip) — silence is exactly when re-engagement matters — but the
 * 7-day stamp caps it at once a week.
 */
export function sellersDueDigest(db: DB, nowMs = Date.now()): User[] {
  return db.users.filter((u) =>
    u.role === "seller" && !u.isSuspended &&
    u.notificationPrefs?.sellerDigest !== false &&
    db.stores.some((s) => s.ownerId === u.id) &&
    (!u.lastDigestAt || nowMs - Date.parse(u.lastDigestAt) >= DIGEST_WINDOW_MS));
}

/**
 * Inactivity nudge candidates: seller has products but no login activity
 * and no order activity for 14+ days, not nudged in the last 14 days,
 * not opted out. Sellers who never logged in after listing count from
 * their latest product/order/store date.
 */
export function sellersDueInactivityNudge(db: DB, nowMs = Date.now()): User[] {
  return db.users.filter((u) => {
    if (u.role !== "seller" || u.isSuspended) return false;
    if (u.notificationPrefs?.sellerDigest === false) return false;
    const store = db.stores.find((s) => s.ownerId === u.id);
    if (!store) return false;
    if (!db.products.some((p) => p.sellerId === u.id)) return false;
    if (u.lastInactivityNudgeAt && nowMs - Date.parse(u.lastInactivityNudgeAt) < INACTIVITY_MS) return false;
    const stamps = [
      u.lastActiveAt, store.createdAt,
      ...db.products.filter((p) => p.sellerId === u.id).map((p) => p.createdAt),
      ...db.orders.filter((o) => o.sellerId === u.id).map((o) => o.updatedAt),
    ].filter(Boolean) as string[];
    const last = Math.max(...stamps.map((s) => Date.parse(s)));
    return nowMs - last >= INACTIVITY_MS;
  });
}

/* ---------- Admin backup / export (export only, no secrets) ---------- */
/** Strip anything secret or private-document from a record copy. */
function stripSecrets<T extends Record<string, any>>(rec: T, keys: string[]): T {
  const copy = { ...rec };
  for (const k of keys) delete copy[k];
  return copy;
}

export function buildBackupExport(db: DB, exportedAt: string) {
  const dayCounts = new Map<string, number>();
  for (const e of db.analyticsEvents || []) dayCounts.set(e.day, (dayCounts.get(e.day) || 0) + 1);
  return {
    meta: {
      app: "VibeMarket", exportedAt, exportVersion: 1,
      note: "Export only — there is no automatic restore. Contains personal data (names, emails, phone numbers, order details). Store safely and never share publicly. Password hashes, tokens, payment screenshots and verification documents are excluded.",
      counts: {
        users: db.users.length, stores: db.stores.length, products: db.products.length,
        orders: db.orders.length, reviews: db.reviews.length,
        buyerReviews: (db.buyerReviews || []).length, reports: db.reports.length,
        conversations: db.conversations.length, messages: db.messages.length,
        notifications: db.notifications.length, auditLog: db.auditLog.length,
      },
    },
    campuses: db.campuses,
    users: db.users.map((u) => stripSecrets(u as any,
      ["passwordHash", "resetTokenHash", "resetTokenExpiry", "verifyCodeHash", "verifyCodeExpiry"])),
    stores: db.stores,
    // Product images are data URLs and would bloat the file; keep counts only.
    products: db.products.map((p) => ({ ...p, images: undefined, imageCount: p.images.length })),
    orders: db.orders.map((o) => ({
      ...o,
      paymentProof: o.paymentProof ? { uploadedAt: o.paymentProof.uploadedAt } : undefined,
      productImage: undefined,
    })),
    reviews: db.reviews,
    buyerReviews: db.buyerReviews || [],
    reports: db.reports,
    verificationSubmissions: db.verificationSubmissions.map((v) =>
      stripSecrets(v as any, ["documentDataUrl"])),
    conversations: db.conversations,
    messages: db.messages.map((m) => stripSecrets(m as any, ["imageDataUrl"])),
    savedProducts: db.savedProducts,
    auditLog: db.auditLog,
    analyticsDailyPageViews: [...dayCounts.entries()].sort().map(([day, pageViews]) => ({ day, pageViews })),
    settings: { adminClaimUsed: !!db.settings?.adminClaimUsed, lastBackupAt: db.settings?.lastBackupAt || null },
  };
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  return [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))].join("\r\n") + "\r\n";
}

export function backupCsv(db: DB, kind: "users" | "stores" | "products" | "orders"): string {
  if (kind === "users") return toCsv(db.users.map((u) => ({
    id: u.id, name: u.name, email: u.email, role: u.role, adminRole: u.adminRole || "",
    campusId: u.campusId, phone: u.phone || "", emailVerified: u.emailVerified !== false,
    isSuspended: !!u.isSuspended, warnings: u.warnings || 0, createdAt: u.createdAt,
  })), ["id", "name", "email", "role", "adminRole", "campusId", "phone", "emailVerified", "isSuspended", "warnings", "createdAt"]);
  if (kind === "stores") return toCsv(db.stores.map((s) => ({
    id: s.id, name: s.name, slug: s.slug, ownerId: s.ownerId, category: s.category,
    campusId: s.campusId, verified: s.verified, founding: isFoundingStore(db, s),
    featured: !!s.featured, isAvailable: s.isAvailable,
    productCount: db.products.filter((p) => p.storeId === s.id).length, createdAt: s.createdAt,
  })), ["id", "name", "slug", "ownerId", "category", "campusId", "verified", "founding", "featured", "isAvailable", "productCount", "createdAt"]);
  if (kind === "products") return toCsv(db.products.map((p) => ({
    id: p.id, name: p.name, storeId: p.storeId, sellerId: p.sellerId, price: p.price,
    category: p.category, campusId: p.campusId, stock: p.stock ?? "", isAvailable: p.isAvailable,
    views: p.views, createdAt: p.createdAt,
  })), ["id", "name", "storeId", "sellerId", "price", "category", "campusId", "stock", "isAvailable", "views", "createdAt"]);
  return toCsv(db.orders.map((o) => ({
    id: o.id, reference: o.reference, productName: o.productName, storeId: o.storeId,
    buyerId: o.buyerId, sellerId: o.sellerId, buyerName: o.buyerName, buyerPhone: o.buyerPhone,
    quantity: o.quantity, unitPrice: o.unitPrice, deliveryFee: o.deliveryFee ?? "", total: o.total,
    paymentMethod: o.paymentMethod || "pay_before_delivery", status: o.status,
    fulfilment: o.fulfilment, createdAt: o.createdAt, updatedAt: o.updatedAt,
  })), ["id", "reference", "productName", "storeId", "buyerId", "sellerId", "buyerName", "buyerPhone",
    "quantity", "unitPrice", "deliveryFee", "total", "paymentMethod", "status", "fulfilment", "createdAt", "updatedAt"]);
}

/** Rough storage size of the whole JSON document, for the admin Backup tab. */
export const estimateDbBytes = (db: DB) => JSON.stringify(db).length;
