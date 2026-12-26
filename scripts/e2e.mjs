// VibeMarket E2E: run against a local production server with a temp DATA_FILE.
// Email verification (gating on): start server with dummy SMTP_* vars +
// MAIL_OUTBOX_FILE=/tmp/vm-outbox.jsonl, pass the same MAIL_OUTBOX_FILE and
// DATA_FILE here. Dormant run: no SMTP vars, no MAIL_OUTBOX_FILE.
// BASE_URL=http://localhost:3100 ADMIN_CLAIM_CODE=... node scripts/e2e.mjs
import { readFileSync, writeFileSync, existsSync } from "fs";
const BASE = process.env.BASE_URL || "http://localhost:3100";
const CLAIM = process.env.ADMIN_CLAIM_CODE || "";
const OUTBOX = process.env.MAIL_OUTBOX_FILE || "";
const PUSH_OUTBOX = process.env.PUSH_OUTBOX_FILE || "";
const DATA_FILE = process.env.DATA_FILE || "";
let pass = 0, fail = 0;
const results = [];
function check(name, cond, extra = "") {
  if (cond) { pass++; results.push(`PASS ${name}`); }
  else { fail++; results.push(`FAIL ${name} ${extra}`); }
}
function client() {
  let cookie = "";
  return async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      method: opts.method || "GET",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const text = await res.text();
    let data = {}; try { data = JSON.parse(text); } catch { /* CSV / plain text */ }
    return { status: res.status, data, text, headers: res.headers };
  };
}
const stamp = Date.now();
const tinyImg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==";

const seller = client(), buyer = client(), buyerB = client(), seller2 = client(), admin = client();

// --- email verification helpers (outbox stub) ---
function outboxMail(email) {
  if (!OUTBOX || !existsSync(OUTBOX)) return [];
  return readFileSync(OUTBOX, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
    .filter((m) => m.to === email);
}
function latestCode(email) {
  const mails = outboxMail(email).filter((m) => m.subject.includes("verification code"));
  const m = mails[mails.length - 1];
  return m ? (m.text.match(/\b(\d{6})\b/) || [])[1] : null;
}
async function verifyWithOutbox(c, email) {
  if (!OUTBOX) return { status: 0, data: {} }; // dormant run: nothing to verify
  const code = latestCode(email);
  return c("/api/auth/verify-email", { method: "POST", body: { code } });
}
function editUserInDataFile(email, patch) {
  const db = JSON.parse(readFileSync(DATA_FILE, "utf8"));
  const u = db.users.find((x) => x.email === email);
  Object.assign(u, patch);
  writeFileSync(DATA_FILE, JSON.stringify(db));
}

// --- seller flow (LASUSTECH) ---
let r = await seller("/api/auth/register", { method: "POST", body: { name: "Test Seller", email: `seller${stamp}@test.ng`, password: "password123", role: "seller", campusId: "lasustech" } });
check("register seller", r.status === 201, JSON.stringify(r.data));
if (OUTBOX) { r = await verifyWithOutbox(seller, `seller${stamp}@test.ng`); check("seller verifies email via outbox code", r.status === 200 && r.data.user.emailVerified === true, JSON.stringify(r.data)); }
r = await seller("/api/stores", { method: "POST", body: { name: `Test Store ${stamp}`, description: "Sneakers on campus", category: "Shoes and Footwear", campusId: "lasustech" } });
check("create store", r.status === 201, JSON.stringify(r.data));
const store = r.data.store;
check("unverified seller has no badge", store.verified === false);
r = await seller("/api/products", { method: "POST", body: { name: `Test Sneakers ${stamp}`, description: "Clean pair", price: 15000, category: "Shoes and Footwear", stock: 5, images: [tinyImg], isAvailable: true } });
check("unverified seller publishes immediately", r.status === 201, JSON.stringify(r.data));
const product = r.data.product;

// --- second seller, different campus (UNILAG) ---
await seller2("/api/auth/register", { method: "POST", body: { name: "UNILAG Seller", email: `seller2${stamp}@test.ng`, password: "password123", role: "seller", campusId: "unilag" } });
await verifyWithOutbox(seller2, `seller2${stamp}@test.ng`);
r = await seller2("/api/stores", { method: "POST", body: { name: `UNILAG Store ${stamp}`, category: "Food and Drinks", campusId: "unilag" } });
check("create UNILAG store", r.status === 201);
r = await seller2("/api/products", { method: "POST", body: { name: `UNILAG Jollof ${stamp}`, price: 2500, category: "Food and Drinks", images: [], isAvailable: true } });
const product2 = r.data.product;
check("UNILAG product published", r.status === 201);

// --- discovery + campus filter ---
const anon = client();
r = await anon(`/api/products?search=${stamp}`);
check("search finds products", r.data.products.length >= 2);
r = await anon(`/api/products?campus=lasustech&search=${stamp}`);
check("campus filter LASUSTECH only", r.data.products.every((p) => p.campusId === "lasustech") && r.data.products.length === 1, JSON.stringify(r.data.products.map(p=>p.campusId)));
r = await anon(`/api/products?campus=unilag&search=${stamp}`);
check("campus filter UNILAG only", r.data.products.length === 1 && r.data.products[0].id === product2.id);
r = await anon(`/api/stores/${store.slug}`);
check("storefront shows product", r.data.products.some((p) => p.id === product.id));
r = await anon("/api/bootstrap");
check("campuses seeded incl UNILAG/LASU/YABATECH", ["lasustech","unilag","lasu","yabatech","lasued"].every((id) => r.data.campuses.some((c) => c.id === id)));

// --- buyer flow ---
r = await buyer("/api/auth/register", { method: "POST", body: { name: "Test Buyer", email: `buyer${stamp}@test.ng`, password: "password123", role: "buyer", campusId: "lasustech" } });
check("register buyer", r.status === 201);
if (OUTBOX) { r = await verifyWithOutbox(buyer, `buyer${stamp}@test.ng`); check("buyer verifies email via outbox code", r.status === 200); }
r = await buyer(`/api/products/${product.id}/save`, { method: "POST", body: {} });
check("save product", r.data.saved === true);
r = await buyer("/api/me/saved");
check("saved list contains product", r.data.products.some((p) => p.id === product.id));

// --- messaging: buyer initiates, seller cannot initiate ---
r = await buyer("/api/conversations", { method: "POST", body: { productId: product.id, text: "Hi, is this available?" } });
check("buyer starts chat", r.status === 201, JSON.stringify(r.data));
const convId = r.data.conversation.id;
r = await seller("/api/conversations", { method: "POST", body: { storeId: store.id } });
check("seller cannot start chat (403)", r.status === 403, `got ${r.status}`);
r = await seller(`/api/conversations/${convId}/messages`, { method: "POST", body: { text: "Yes! Transfer to GTBank 0123456789 Test Seller." } });
check("seller replies in buyer-started chat", r.status === 201);
r = await buyer(`/api/conversations/${convId}`);
check("buyer reads thread with seller reply", r.data.messages.length === 2);
await buyerB("/api/auth/register", { method: "POST", body: { name: "Buyer B", email: `buyerb${stamp}@test.ng`, password: "password123", role: "buyer" } });
await verifyWithOutbox(buyerB, `buyerb${stamp}@test.ng`);
r = await buyerB(`/api/conversations/${convId}`);
check("third user cannot read thread (404)", r.status === 404, `got ${r.status}`);

// --- order + idempotency ---
const idem = `idem-${stamp}`;
const orderBody = { productId: product.id, quantity: 2, buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection", address: "Main gate", paymentMethod: "pay_before_delivery", idempotencyKey: idem };
r = await buyer("/api/orders", { method: "POST", body: orderBody });
check("place order", r.status === 201, JSON.stringify(r.data));
const order = r.data.order;
check("server-calculated total 30000", order.total === 30000 && order.unitPrice === 15000);
check("order reference generated", /^VM-/.test(order.reference));
r = await buyer("/api/orders", { method: "POST", body: orderBody });
check("duplicate submit does not duplicate", r.data.order.id === order.id && r.data.duplicate === true);
r = await buyer("/api/orders");
check("buyer has exactly 1 order", r.data.orders.length === 1);
r = await buyerB(`/api/orders/${order.id}`);
check("buyer B cannot read buyer A order (404)", r.status === 404, `got ${r.status}`);
r = await seller2(`/api/products/${product.id}`, { method: "PATCH", body: { name: "Hijack", price: 1, category: "Other", images: [] } });
check("seller cannot edit another seller product (403)", r.status === 403, `got ${r.status}`);

// --- accept + payment instructions + proof flow ---
r = await seller(`/api/orders/${order.id}`, { method: "PATCH", body: { status: "accepted", paymentInstructions: "GTBank 0123456789 Test Seller" } });
check("seller accepts with payment instructions", r.data.order.status === "accepted");
r = await buyer(`/api/orders/${order.id}`);
check("buyer sees payment instructions", r.data.order.paymentInstructions.includes("GTBank"));
r = await buyer(`/api/orders/${order.id}/payment-proof`, { method: "POST", body: { imageDataUrl: tinyImg } });
check("buyer uploads proof -> payment_proof_submitted (not confirmed)", r.data.order.status === "payment_proof_submitted", r.data.order?.status);
r = await buyerB(`/api/orders/${order.id}`);
check("third user cannot view proof/order (404)", r.status === 404);
r = await seller(`/api/orders/${order.id}`);
check("seller can view proof image", !!r.data.order.paymentProof?.dataUrl);
check("timeline events present", ["pending_acceptance","accepted","payment_proof_submitted"].every((st) =>
  r.data.order.statusHistory.some((h) => h.status === st)));
r = await buyer(`/api/orders/${order.id}`, { method: "PATCH", body: { status: "payment_confirmed" } });
check("buyer cannot self-confirm payment (403)", r.status === 403, `got ${r.status}`);
r = await seller(`/api/orders/${order.id}`, { method: "PATCH", body: { status: "payment_confirmed" } });
check("seller confirms payment", r.data.order.status === "payment_confirmed");
r = await seller(`/api/orders/${order.id}`, { method: "PATCH", body: { status: "ready_for_collection" } });
check("seller ready_for_collection", r.data.order.status === "ready_for_collection");
r = await buyer(`/api/orders/${order.id}`, { method: "PATCH", body: { status: "completed" } });
check("buyer confirm receipt -> completed", r.data.order.status === "completed");
r = await buyer(`/api/orders/${order.id}/review`, { method: "POST", body: { rating: 5, text: "Great seller" } });
check("completed-order review", r.status === 201);

// --- notifications ---
r = await seller("/api/notifications");
check("seller notifications exist", r.data.notifications.length >= 2);
r = await buyer("/api/notifications");
check("buyer notifications exist", r.data.notifications.length >= 2);


// --- email verification: gating, codes, cooldown, expiry, attempts ---
if (OUTBOX) {
  const gateSeller = client(), gateBuyer = client();
  const gsEmail = `gateseller${stamp}@test.ng`;
  r = await gateSeller("/api/auth/register", { method: "POST", body: { name: "Gate Seller", email: gsEmail, password: "password123", role: "seller", campusId: "lasustech" } });
  check("new registration starts unverified", r.status === 201 && r.data.user.emailVerified === false && r.data.emailVerification.required === true, JSON.stringify(r.data));
  check("verification code emailed via outbox", !!latestCode(gsEmail) && outboxMail(gsEmail)[0].subject === "Your VibeMarket verification code");
  r = await gateSeller("/api/stores", { method: "POST", body: { name: `Gate Store ${stamp}`, category: "Other", campusId: "lasustech" } });
  check("unverified seller cannot create store (403)", r.status === 403 && r.data.code === "email_unverified", `got ${r.status} ${JSON.stringify(r.data)}`);
  const gsCode = latestCode(gsEmail);
  const wrong = gsCode === "000000" ? "111111" : "000000";
  r = await gateSeller("/api/auth/verify-email", { method: "POST", body: { code: wrong } });
  check("wrong verification code fails", r.status === 400, `got ${r.status}`);
  r = await gateSeller("/api/auth/resend-verification", { method: "POST", body: {} });
  check("resend within 60s cooldown blocked (429)", r.status === 429 && r.data.retryAfterSeconds > 0, `got ${r.status}`);
  r = await gateSeller("/api/auth/verify-email", { method: "POST", body: { code: gsCode } });
  check("correct code verifies email", r.status === 200 && r.data.user.emailVerified === true, JSON.stringify(r.data));
  r = await gateSeller("/api/stores", { method: "POST", body: { name: `Gate Store ${stamp}`, category: "Other", campusId: "lasustech" } });
  check("verified seller can create store", r.status === 201, JSON.stringify(r.data));

  const gbEmail = `gatebuyer${stamp}@test.ng`;
  await gateBuyer("/api/auth/register", { method: "POST", body: { name: "Gate Buyer", email: gbEmail, password: "password123", role: "buyer", campusId: "lasustech" } });
  r = await gateBuyer("/api/conversations", { method: "POST", body: { productId: product.id, text: "Hi" } });
  check("unverified buyer cannot start conversation (403)", r.status === 403 && r.data.code === "email_unverified", `got ${r.status}`);
  r = await gateBuyer("/api/orders", { method: "POST", body: { ...orderBody, idempotencyKey: `gate-${stamp}` } });
  check("unverified buyer cannot place order (403)", r.status === 403 && r.data.code === "email_unverified", `got ${r.status}`);
  r = await gateBuyer(`/api/products/${product.id}/save`, { method: "POST", body: {} });
  check("unverified buyer can still save/browse", r.status === 200);
  r = await verifyWithOutbox(gateBuyer, gbEmail);
  check("gate buyer verifies", r.status === 200);
  r = await gateBuyer("/api/conversations", { method: "POST", body: { productId: product.id, text: "Hi, verified now" } });
  check("verified buyer can start conversation", r.status === 201, JSON.stringify(r.data));

  // expired code + resend after cooldown
  const expC = client(); const expEmail = `expired${stamp}@test.ng`;
  await expC("/api/auth/register", { method: "POST", body: { name: "Expired Code", email: expEmail, password: "password123", role: "buyer" } });
  const expCode = latestCode(expEmail);
  editUserInDataFile(expEmail, { verifyCodeExpiry: new Date(Date.now() - 1000).toISOString() });
  r = await expC("/api/auth/verify-email", { method: "POST", body: { code: expCode } });
  check("expired code fails", r.status === 400 && /expired/i.test(r.data.error), JSON.stringify(r.data));
  editUserInDataFile(expEmail, { verifyCodeLastSentAt: new Date(Date.now() - 61_000).toISOString() });
  r = await expC("/api/auth/resend-verification", { method: "POST", body: {} });
  check("resend after cooldown sends new code", r.status === 200 && r.data.sent === true, JSON.stringify(r.data));
  r = await verifyWithOutbox(expC, expEmail);
  check("resent code verifies", r.status === 200);

  // max attempts invalidates code
  const attC = client(); const attEmail = `attempts${stamp}@test.ng`;
  await attC("/api/auth/register", { method: "POST", body: { name: "Attempts", email: attEmail, password: "password123", role: "buyer" } });
  const attCode = latestCode(attEmail);
  const attWrong = attCode === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) r = await attC("/api/auth/verify-email", { method: "POST", body: { code: attWrong } });
  check("5th wrong attempt invalidates code", r.status === 400 && /Too many/i.test(r.data.error), JSON.stringify(r.data));
  r = await attC("/api/auth/verify-email", { method: "POST", body: { code: attCode } });
  check("correct code rejected after invalidation", r.status === 400, `got ${r.status}`);
} else {
  // Dormant mode: no SMTP -> no gating, no pretending codes were sent.
  r = await anon("/api/bootstrap");
  check("dormant: email verification not configured", r.data.emailVerification.configured === false && r.data.emailVerification.required === false);
  const dormant = client();
  r = await dormant("/api/auth/register", { method: "POST", body: { name: "Dormant Seller", email: `dormant${stamp}@test.ng`, password: "password123", role: "seller", campusId: "lasustech" } });
  check("dormant: register works, verification not required", r.status === 201 && r.data.emailVerification.required === false && r.data.emailVerification.sent === false, JSON.stringify(r.data));
  r = await dormant("/api/stores", { method: "POST", body: { name: `Dormant Store ${stamp}`, category: "Other", campusId: "lasustech" } });
  check("dormant: unverified seller not gated", r.status === 201, JSON.stringify(r.data));
  r = await dormant("/api/auth/resend-verification", { method: "POST", body: {} });
  check("dormant: resend honestly reports not configured", r.status === 200 && r.data.configured === false, JSON.stringify(r.data));
}

// --- admin ---
r = await buyer("/api/admin/stats");
check("normal user admin API 403", r.status === 403, `got ${r.status}`);
// seller submits verification (pending, no badge yet)
r = await seller("/api/verification", { method: "POST", body: { documentType: "Student ID", documentDataUrl: tinyImg } });
check("verification submission pending", r.status === 201 && r.data.status === "pending");
r = await anon(`/api/stores/${store.slug}`);
check("no badge before admin approval", r.data.store.verified === false);
// claim flow
r = await admin("/api/auth/register", { method: "POST", body: { name: "Theophilus", email: "omoleewotheophilus@gmail.com", password: "password123", role: "buyer" } });
check("admin email registers as normal user first", r.status === 201 || r.status === 409);
if (r.status === 409) await admin("/api/auth/login", { method: "POST", body: { email: "omoleewotheophilus@gmail.com", password: "password123" } });
await verifyWithOutbox(admin, "omoleewotheophilus@gmail.com");
r = await admin("/api/admin/stats");
check("admin email has no admin access before claim (403)", r.status === 403, `got ${r.status}`);
r = await admin("/api/admin/claim", { method: "POST", body: { code: "WRONG-CODE" } });
check("claim with wrong code fails", r.status === 403, `got ${r.status}`);
if (CLAIM) {
  r = await admin("/api/admin/claim", { method: "POST", body: { code: CLAIM } });
  check("claim with right code grants full_admin", r.status === 200 && r.data.adminRole === "full_admin", JSON.stringify(r.data));
  r = await admin("/api/admin/claim", { method: "POST", body: { code: CLAIM } });
  check("claim code cannot be reused", r.status === 409, `got ${r.status}`);
  r = await admin("/api/admin/stats");
  check("full admin stats", r.status === 200 && r.data.stats.products >= 2);
  check("admin stats reports email sending configured state", r.data.emailSendingConfigured === !!OUTBOX, JSON.stringify(r.data.emailSendingConfigured));
  // verification approval -> badge
  r = await admin("/api/admin/verification");
  const sub = r.data.submissions.find((v) => v.status === "pending");
  check("admin sees verification queue", !!sub);
  r = await admin(`/api/admin/verification/${sub.id}`, { method: "PATCH", body: { status: "approved" } });
  check("admin approves verification", r.status === 200);
  r = await anon(`/api/stores/${store.slug}`);
  check("verified badge shows after approval", r.data.store.verified === true);
  r = await anon(`/api/products/${product.id}`);
  check("badge on product storeVerified", r.data.product.storeVerified === true);
  // promote buyerB to sub_admin, test limits
  r = await admin("/api/admin/users");
  const buyerBUser = r.data.users.find((u) => u.email === `buyerb${stamp}@test.ng`);
  const aira = r.data.users.find((u) => u.email === "aira@vibemarket.local");
  check("Aira sub-admin seeded", !!aira && aira.adminRole === "sub_admin" && aira.name.includes("Aira"));
  check("grandfathered Aira shows email verified in admin users", aira.emailVerified === true);
  check("admin users list shows email verified status", r.data.users.every((u) => typeof u.emailVerified === "boolean"));
  r = await admin(`/api/admin/users/${buyerBUser.id}`, { method: "PATCH", body: { action: "promote_sub" } });
  check("full admin promotes sub_admin", r.status === 200);
  // report by buyer, sub_admin resolves + removes listing
  r = await buyer("/api/reports", { method: "POST", body: { targetType: "product", targetId: product2.id, reason: "Suspected fake listing" } });
  check("buyer reports listing", r.status === 201);
  r = await buyerB("/api/admin/reports");
  const report = r.data.reports.find((x) => x.status === "open");
  check("sub_admin sees reports queue", !!report);
  r = await buyerB(`/api/admin/reports/${report.id}`, { method: "PATCH", body: { action: "remove_listing" } });
  check("sub_admin resolves report + removes listing", r.status === 200);
  r = await anon(`/api/products/${product2.id}`);
  check("removed listing gone", r.status === 404);
  r = await buyerB(`/api/admin/users/${buyerBUser.id}`, { method: "PATCH", body: { action: "promote_sub" } });
  check("sub_admin role-change attempt 403", r.status === 403, `got ${r.status}`);
  r = await buyerB(`/api/admin/users/${buyerBUser.id}`, { method: "DELETE", body: {} });
  check("sub_admin cannot delete users (403)", r.status === 403, `got ${r.status}`);
  r = await admin("/api/admin/audit");
  check("audit log records actor/actions", r.data.auditLog.length >= 3 && r.data.auditLog.some((a) => a.action === "verification.approved"));
} else {
  results.push("SKIP admin claim tests (ADMIN_CLAIM_CODE not provided)");
}

// --- web push subscriptions + dispatch (outbox stub) ---
{
  const anon2 = client();
  let r = await anon2("/api/push/subscribe", { method: "POST", body: { subscription: { endpoint: "https://push.example.com/x", keys: { p256dh: "k", auth: "a" } } } });
  check("push subscribe unauthenticated 401", r.status === 401, `got ${r.status}`);
  r = await anon2("/api/push/status");
  check("push status unauthenticated 401", r.status === 401, `got ${r.status}`);
  const fakeSub = (id) => ({ subscription: { endpoint: `https://push.example.com/${id}-${stamp}`,
    keys: { p256dh: "test-p256dh-key", auth: "test-auth-key" } }, userAgent: "E2E" });
  r = await seller("/api/push/subscribe", { method: "POST", body: { subscription: { endpoint: "not-a-url", keys: {} } } });
  check("push subscribe rejects invalid subscription", r.status === 400, `got ${r.status}`);
  r = await seller("/api/push/subscribe", { method: "POST", body: fakeSub("seller-phone") });
  check("seller subscribes device", r.status === 201 && r.data.devices >= 1, JSON.stringify(r.data));
  r = await seller("/api/push/subscribe", { method: "POST", body: fakeSub("seller-phone") });
  check("re-subscribe same endpoint does not duplicate", r.status === 201, JSON.stringify(r.data));
  r = await seller("/api/push/status");
  check("push status shows devices", r.data.devices >= 1 && (PUSH_OUTBOX ? r.data.configured === true : true), JSON.stringify(r.data));
  const sellerDevices = r.data.devices;
  // buyer cannot delete seller's subscription (auth isolation)
  r = await buyer("/api/push/subscribe", { method: "DELETE", body: { endpoint: `https://push.example.com/seller-phone-${stamp}` } });
  r = await seller("/api/push/status");
  check("other user cannot delete my subscription", r.data.devices === sellerDevices, JSON.stringify(r.data));
  if (PUSH_OUTBOX) {
    const pushLines = () => existsSync(PUSH_OUTBOX)
      ? readFileSync(PUSH_OUTBOX, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
    const before = pushLines().length;
    // new order -> push to seller (product may have stock left; use quantity 1)
    r = await buyer("/api/orders", { method: "POST", body: { productId: product.id, quantity: 1,
      buyerName: "Push Buyer", buyerPhone: "08030000000", fulfilment: "collection",
      idempotencyKey: `push-order-${stamp}` } });
    check("push test order placed", r.status === 201 || r.status === 200, JSON.stringify(r.data).slice(0, 200));
    // message -> push to seller, body must not contain message text
    r = await buyer("/api/conversations", { method: "POST", body: { storeId: store.id, text: "SECRET-MESSAGE-TEXT" } });
    check("push test message sent", r.status === 201, JSON.stringify(r.data).slice(0, 200));
    let lines = [];
    for (let i = 0; i < 20; i++) { lines = pushLines().slice(before);
      if (lines.length >= 2) break; await new Promise((res) => setTimeout(res, 250)); }
    check("push dispatched for order + message", lines.length >= 2, `got ${lines.length}`);
    check("order push has safe body + deep link", lines.some((l) => l.payload.title === "New order received" && l.payload.url.startsWith("/orders/")));
    check("message push never contains message text", lines.every((l) => !JSON.stringify(l.payload).includes("SECRET-MESSAGE-TEXT")));
  } else {
    results.push("SKIP push dispatch tests (PUSH_OUTBOX_FILE not provided)");
  }
  r = await seller("/api/push/subscribe", { method: "DELETE", body: { endpoint: `https://push.example.com/seller-phone-${stamp}` } });
  check("seller unsubscribes own device", r.status === 200 && r.data.devices === sellerDevices - 1, JSON.stringify(r.data));
}

// --- pay on delivery / meetup & inspect ---
{
  r = await seller("/api/products", { method: "POST", body: { name: `POD Shoes ${stamp}`, price: 10000, category: "Shoes and Footwear", stock: 10, images: [], isAvailable: true } });
  const podProduct = r.data.product;
  check("POD product listed", r.status === 201);
  // default payment method
  r = await buyer("/api/orders", { method: "POST", body: { productId: podProduct.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection",
    idempotencyKey: `pod-${stamp}` } });
  check("order defaults to pay_on_delivery", r.status === 201 && r.data.order.paymentMethod === "pay_on_delivery", JSON.stringify(r.data).slice(0, 200));
  const podOrder = r.data.order;
  // seller accepts with delivery fee + meetup proposal
  const meetTime = new Date(Date.now() + 3600_000).toISOString();
  r = await seller(`/api/orders/${podOrder.id}`, { method: "PATCH", body: { status: "accepted",
    deliveryFee: 500, meetupPlace: "LASUSTECH main gate", meetupTime: meetTime } });
  check("POD accept sets delivery fee + recalculates total", r.data.order.deliveryFee === 500 && r.data.order.total === 10500, JSON.stringify(r.data.order));
  check("POD meetup proposed by seller, seller confirmed", r.data.order.meetup?.place === "LASUSTECH main gate" && r.data.order.meetup.sellerConfirmed === true && r.data.order.meetup.buyerConfirmed === false);
  // payment proof blocked for POD
  r = await buyer(`/api/orders/${podOrder.id}/payment-proof`, { method: "POST", body: { imageDataUrl: tinyImg } });
  check("POD payment-proof upload blocked (409)", r.status === 409, `got ${r.status}`);
  // buyer counter-proposes, seller confirms -> both confirmed
  r = await buyer(`/api/orders/${podOrder.id}/meetup`, { method: "POST", body: { action: "propose",
    place: "School library entrance", time: meetTime } });
  check("buyer can propose meetup change", r.status === 200 && r.data.order.meetup.place === "School library entrance" && r.data.order.meetup.buyerConfirmed === true);
  r = await seller(`/api/orders/${podOrder.id}/meetup`, { method: "POST", body: { action: "confirm" } });
  check("both confirm -> meetup_confirmed", r.data.order.status === "meetup_confirmed", JSON.stringify(r.data.order).slice(0, 200));
  // handover code only visible to buyer
  r = await buyer(`/api/orders/${podOrder.id}`);
  const code = r.data.order.handoverCode;
  check("buyer sees 4-digit handover code", /^\d{4}$/.test(code || ""), String(code));
  r = await seller(`/api/orders/${podOrder.id}`);
  check("seller never sees handover code", !r.data.order.handoverCode);
  // wrong code, then buyer receipt, then correct code -> completed
  const wrongCode = code === "0000" ? "1111" : "0000";
  r = await seller(`/api/orders/${podOrder.id}/handover`, { method: "POST", body: { code: wrongCode } });
  check("wrong handover code rejected", r.status === 400, `got ${r.status}`);
  r = await buyer(`/api/orders/${podOrder.id}/handover`, { method: "POST", body: { code } });
  check("buyer cannot enter handover code (403)", r.status === 403, `got ${r.status}`);
  r = await buyer(`/api/orders/${podOrder.id}/meetup`, { method: "POST", body: { action: "confirm_receipt" } });
  check("buyer confirms receipt (not completed until code)", r.data.order.buyerReceiptConfirmed === true && r.data.order.status === "meetup_confirmed");
  r = await seller(`/api/orders/${podOrder.id}/handover`, { method: "POST", body: { code } });
  check("correct handover code completes order", r.data.order.status === "completed", JSON.stringify(r.data.order).slice(0, 200));
  r = await buyer(`/api/orders/${podOrder.id}/review`, { method: "POST", body: { rating: 5, text: "Inspected and paid at meetup" } });
  check("POD completed order review is verified_order", r.status === 201 && r.data.review.kind === "verified_order");

  // cancel after both confirm requires reason
  r = await buyer("/api/orders", { method: "POST", body: { productId: podProduct.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection", paymentMethod: "pay_on_delivery",
    idempotencyKey: `pod-cancel-${stamp}` } });
  const cancelOrder = r.data.order;
  await seller(`/api/orders/${cancelOrder.id}`, { method: "PATCH", body: { status: "accepted", deliveryFee: 0,
    meetupPlace: "Main gate", meetupTime: meetTime } });
  await buyer(`/api/orders/${cancelOrder.id}/meetup`, { method: "POST", body: { action: "confirm" } });
  r = await buyer(`/api/orders/${cancelOrder.id}/meetup`, { method: "POST", body: { action: "cancel", reason: "" } });
  check("cancel after confirm without reason blocked", r.status === 400, `got ${r.status}`);
  r = await buyer(`/api/orders/${cancelOrder.id}/meetup`, { method: "POST", body: { action: "cancel", reason: "Changed my mind" } });
  check("cancel after confirm with reason recorded", r.data.order.status === "cancelled" && r.data.order.cancelledAfterConfirm === true);

  // no-show report (meetup time in the past)
  r = await buyer("/api/orders", { method: "POST", body: { productId: podProduct.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection", paymentMethod: "pay_on_delivery",
    idempotencyKey: `pod-noshow-${stamp}` } });
  const nsOrder = r.data.order;
  const pastTime = new Date(Date.now() - 3600_000).toISOString();
  await seller(`/api/orders/${nsOrder.id}`, { method: "PATCH", body: { status: "accepted", deliveryFee: 0,
    meetupPlace: "Main gate", meetupTime: pastTime } });
  await buyer(`/api/orders/${nsOrder.id}/meetup`, { method: "POST", body: { action: "confirm" } });
  r = await seller(`/api/orders/${nsOrder.id}/meetup`, { method: "POST", body: { action: "report_no_show", reason: "Waited 40 minutes" } });
  check("seller reports buyer no-show -> disputed", r.data.order.status === "disputed" && !!r.data.order.noShow, JSON.stringify(r.data.order).slice(0, 200));

  // not as described at meetup
  r = await buyer("/api/orders", { method: "POST", body: { productId: podProduct.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection", paymentMethod: "pay_on_delivery",
    idempotencyKey: `pod-nad-${stamp}` } });
  const nadOrder = r.data.order;
  await seller(`/api/orders/${nadOrder.id}`, { method: "PATCH", body: { status: "accepted", deliveryFee: 0,
    meetupPlace: "Main gate", meetupTime: meetTime } });
  await buyer(`/api/orders/${nadOrder.id}/meetup`, { method: "POST", body: { action: "confirm" } });
  r = await buyer(`/api/orders/${nadOrder.id}/meetup`, { method: "POST", body: { action: "report_not_as_described", reason: "Different colour from listing" } });
  check("buyer reports not-as-described -> disputed, no payment", r.data.order.status === "disputed");
  // reliability visible on store
  r = await anon(`/api/stores/${store.slug}`);
  check("store reliability counts completed orders", r.data.store.reliability.completedOrders >= 2, JSON.stringify(r.data.store.reliability));
}


// --- two-way blind reviews (seller reviews buyer) ---
{
  // buyer already reviewed seller on 2 completed orders; seller has not
  // reviewed the buyer yet, so those verified reviews are still blind.
  r = await anon(`/api/stores/${store.slug}`);
  check("blind verified reviews not public or counted",
    r.data.store.verifiedReviewCount === 0 && r.data.reviews.length === 0,
    JSON.stringify(r.data.store));
  r = await seller(`/api/orders/${order.id}`);
  check("seller sees New buyer before any revealed buyer review",
    r.data.order.buyerRating?.isNewBuyer === true && r.data.order.buyerRating?.count === 0,
    JSON.stringify(r.data.order.buyerRating));
  check("blind state: seller cannot see buyer review content",
    r.data.reviewState?.revealed === false && r.data.reviewState?.buyerReviewed === true
    && r.data.counterpartReview === null && r.data.myReview === null,
    JSON.stringify(r.data.reviewState));
  r = await buyer(`/api/orders/${order.id}`);
  check("buyer sees own blind review, not seller's",
    !!r.data.myReview && r.data.myReview.revealed === false && r.data.counterpartReview === null);
  r = await buyer("/api/me/buyer-reviews");
  check("buyer profile: no leaked blind reviews",
    r.data.buyerRating.count === 0 && r.data.reviews.length === 0, JSON.stringify(r.data.buyerRating));
  // permissions
  r = await buyer(`/api/orders/${order.id}/buyer-review`, { method: "POST", body: { rating: 5 } });
  check("buyer cannot review themselves (403)", r.status === 403, `got ${r.status}`);
  r = await seller2(`/api/orders/${order.id}/buyer-review`, { method: "POST", body: { rating: 5 } });
  check("non-order seller cannot review buyer (404)", r.status === 404, `got ${r.status}`);
  r = await buyerB(`/api/orders/${order.id}/buyer-review`, { method: "POST", body: { rating: 5 } });
  check("third user cannot review buyer (404)", r.status === 404, `got ${r.status}`);
  // seller reviews buyer on first order -> both submitted -> reveal
  r = await seller(`/api/orders/${order.id}/buyer-review`, { method: "POST",
    body: { rating: 5, text: "Showed up on time, paid as agreed", tags: ["Showed up on time", "Paid as agreed", "Bogus tag"] } });
  check("seller reviews buyer after completion", r.status === 201 && r.data.revealed === true, JSON.stringify(r.data));
  check("invalid buyer-review tags filtered", JSON.stringify(r.data.review.tags) === JSON.stringify(["Showed up on time", "Paid as agreed"]));
  r = await seller(`/api/orders/${order.id}/buyer-review`, { method: "POST", body: { rating: 1 } });
  check("duplicate buyer review blocked (409)", r.status === 409, `got ${r.status}`);
  r = await seller(`/api/orders/${order.id}/buyer-review`, { method: "PATCH", body: { rating: 1 } });
  check("no editing buyer review after reveal (409)", r.status === 409, `got ${r.status}`);
  r = await buyer(`/api/orders/${order.id}/review`, { method: "PATCH", body: { rating: 1, text: "revenge" } });
  check("no editing seller review after reveal (409)", r.status === 409, `got ${r.status}`);
  r = await buyer("/api/me/buyer-reviews");
  check("buyer sees revealed seller review in profile",
    r.data.buyerRating.rating === 5 && r.data.buyerRating.count === 1
    && r.data.reviews[0]?.text.includes("paid as agreed"), JSON.stringify(r.data.buyerRating));
  r = await buyer("/api/notifications");
  check("buyer notified when review about them revealed",
    r.data.notifications.some((n) => /review about you is now visible/i.test(n.title)));
  r = await seller("/api/notifications");
  check("seller prompted to review buyer on completion",
    r.data.notifications.some((n) => /review the buyer/i.test(n.title)));
  // second completed order (POD): seller reviews buyer 4 -> aggregate 4.5/2
  r = await seller("/api/orders?as=seller");
  const otherCompleted = r.data.orders.find((o) => o.status === "completed" && o.id !== order.id);
  check("seller order list shows buyer rating + review prompt",
    !!otherCompleted && otherCompleted.needsMyReview === true && otherCompleted.buyerRating?.count === 1,
    JSON.stringify(otherCompleted?.buyerRating));
  r = await seller(`/api/orders/${otherCompleted.id}/buyer-review`, { method: "POST",
    body: { rating: 4, text: "Good buyer", tags: ["Respectful"] } });
  check("seller reviews buyer on POD order", r.status === 201 && r.data.revealed === true);
  r = await buyer("/api/me/buyer-reviews");
  check("buyer rating aggregate maths (5+4)/2=4.5",
    r.data.buyerRating.rating === 4.5 && r.data.buyerRating.count === 2, JSON.stringify(r.data.buyerRating));
  r = await anon(`/api/stores/${store.slug}`);
  check("revealed verified reviews now public + counted",
    r.data.store.verifiedReviewCount === 2 && r.data.reviews.length === 2, JSON.stringify(r.data.store));
  check("buyer reviews never on public storefront",
    !JSON.stringify(r.data).includes("Showed up on time, paid as agreed"));
  // cancelled/rejected order: no reviews either way
  r = await buyer("/api/orders", { method: "POST", body: { productId: product.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection",
    paymentMethod: "pay_before_delivery", idempotencyKey: `twoway-reject-${stamp}` } });
  const rejectedOrder = r.data.order;
  await seller(`/api/orders/${rejectedOrder.id}`, { method: "PATCH", body: { status: "rejected", rejectionReason: "Out of stock" } });
  r = await seller(`/api/orders/${rejectedOrder.id}/buyer-review`, { method: "POST", body: { rating: 1 } });
  check("no buyer review for rejected order (409)", r.status === 409, `got ${r.status}`);
  r = await buyer(`/api/orders/${rejectedOrder.id}/review`, { method: "POST", body: { rating: 1 } });
  check("no seller review for rejected order (409)", r.status === 409, `got ${r.status}`);
  // seller-first blind review: hidden + editable until buyer submits
  r = await seller("/api/products", { method: "POST", body: { name: `TwoWay Item ${stamp}`, price: 3000, category: "Other", stock: 3, images: [], isAvailable: true } });
  const twProduct = r.data.product;
  r = await buyer("/api/orders", { method: "POST", body: { productId: twProduct.id, quantity: 1,
    buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection",
    paymentMethod: "pay_before_delivery", idempotencyKey: `twoway-blind-${stamp}` } });
  const twOrder = r.data.order;
  await seller(`/api/orders/${twOrder.id}`, { method: "PATCH", body: { status: "accepted" } });
  await seller(`/api/orders/${twOrder.id}`, { method: "PATCH", body: { status: "ready_for_collection" } });
  await buyer(`/api/orders/${twOrder.id}`, { method: "PATCH", body: { status: "completed" } });
  r = await seller(`/api/orders/${twOrder.id}/buyer-review`, { method: "POST", body: { rating: 3, text: "A bit late", tags: ["Late"] } });
  check("seller-first buyer review stays blind", r.status === 201 && r.data.revealed === false);
  r = await buyer(`/api/orders/${twOrder.id}`);
  check("buyer cannot see blind seller review content",
    r.data.counterpartReview === null && r.data.reviewState.revealed === false
    && !JSON.stringify(r.data).includes("A bit late"));
  r = await buyer("/api/me/buyer-reviews");
  check("blind buyer review excluded from aggregate", r.data.buyerRating.count === 2);
  r = await seller(`/api/orders/${twOrder.id}/buyer-review`, { method: "PATCH", body: { rating: 2, text: "Very late", tags: ["Late", "Hard to reach"] } });
  check("seller can edit buyer review while blind", r.status === 200 && r.data.review.rating === 2);
  r = await buyer(`/api/orders/${twOrder.id}/review`, { method: "POST", body: { rating: 5, text: "Good product" } });
  check("buyer submitting reveals both reviews", r.status === 201 && r.data.revealed === true);
  r = await buyer("/api/me/buyer-reviews");
  check("aggregate after reveal (5+4+2)/3=3.7",
    r.data.buyerRating.rating === 3.7 && r.data.buyerRating.count === 3, JSON.stringify(r.data.buyerRating));
  // conversation header data for seller
  r = await seller(`/api/conversations/${convId}`);
  check("seller conversation shows buyer rating", r.data.conversation.buyerRating?.count === 3,
    JSON.stringify(r.data.conversation.buyerRating));
  r = await buyer(`/api/conversations/${convId}`);
  check("buyer conversation does not expose buyerRating field", !r.data.conversation.buyerRating);
  // admin: buyer reviews listed + removable
  if (CLAIM) {
    r = await admin("/api/admin/reviews");
    const br = r.data.reviews.find((x) => x.direction === "seller_to_buyer");
    check("admin sees seller-to-buyer reviews", !!br && br.kind === "buyer_review");
    r = await admin(`/api/admin/reviews/${br.id}`, { method: "DELETE", body: { reason: "E2E moderation" } });
    check("admin removes buyer review", r.status === 200);
    r = await buyer("/api/me/buyer-reviews");
    check("removed buyer review leaves aggregate", r.data.buyerRating.count === 2, JSON.stringify(r.data.buyerRating));
  }
}

// --- shareable review links ---
{
  r = await anon(`/api/review-store/${store.slug}`);
  check("review link page data public", r.status === 200 && r.data.store.slug === store.slug && r.data.me === null);
  const anonReview = client();
  r = await anonReview(`/api/review-store/${store.slug}`, { method: "POST", body: { rating: 5, text: "anon" } });
  check("anonymous cannot review (401, signup required)", r.status === 401, `got ${r.status}`);
  r = await seller(`/api/review-store/${store.slug}`, { method: "POST", body: { rating: 5, text: "my own store" } });
  check("seller cannot review own store (403)", r.status === 403, `got ${r.status}`);
  // store already has verified 5-star reviews; add 1-star customer review -> weighted
  r = await buyerB(`/api/review-store/${store.slug}`, { method: "POST", body: { rating: 1, text: "Bought offline before" } });
  check("customer review via link created", r.status === 201 && r.data.review.kind === "customer", JSON.stringify(r.data));
  r = await anon(`/api/review-store/${store.slug}`);
  const s1 = r.data.store;
  check("review counts split by type", s1.customerReviewCount === 1 && s1.verifiedReviewCount >= 1, JSON.stringify(s1));
  const expected = Math.round(((s1.verifiedReviewCount * 5 * 2) + 1) / (s1.verifiedReviewCount * 2 + 1) * 10) / 10;
  check("overall rating weights verified reviews double", s1.rating === expected, `${s1.rating} vs ${expected}`);
  check("reviews labelled by kind", r.data.reviews.every((x) => ["verified_order", "customer"].includes(x.kind)));
  // duplicate edits instead of creating second review
  r = await buyerB(`/api/review-store/${store.slug}`, { method: "POST", body: { rating: 4, text: "Updated: actually good" } });
  check("second submission edits same customer review", r.status === 200 && r.data.edited === true);
  r = await anon(`/api/review-store/${store.slug}`);
  check("still one customer review after edit", r.data.store.customerReviewCount === 1);
  // seller dashboard exposes review link
  r = await seller("/api/seller/dashboard");
  check("seller dashboard has shareable review link", r.data.reviewLink === `https://vibemarket.com.ng/review/${store.slug}`, r.data.reviewLink);
}

// --- analytics beacon + admin analytics ---
{
  const anon3 = client();
  r = await anon3("/api/analytics/beacon", { method: "POST", body: { path: "/", referrer: "https://www.google.com/" } });
  check("beacon tracks public home page", r.status === 200 && r.data.tracked === true, JSON.stringify(r.data));
  r = await anon3("/api/analytics/beacon", { method: "POST", body: { path: `/product/${product.id}` } });
  check("beacon tracks product page", r.data.tracked === true);
  r = await anon3("/api/analytics/beacon", { method: "POST", body: { path: "/explore?search=sneakers&category=Shoes%20and%20Footwear" } });
  check("beacon tracks explore search", r.data.tracked === true);
  for (const priv of ["/admin", "/orders", "/messages", "/profile", "/api/orders"]) {
    r = await anon3("/api/analytics/beacon", { method: "POST", body: { path: priv } });
    check(`beacon does not track private ${priv}`, r.data.tracked === false, JSON.stringify(r.data));
  }
  r = await buyer("/api/admin/analytics");
  check("normal user analytics 403", r.status === 403, `got ${r.status}`);
  if (CLAIM) {
    r = await admin("/api/admin/analytics");
    check("full admin analytics loads", r.status === 200 && !!r.data.analytics, JSON.stringify(r.data).slice(0, 200));
    const a = r.data.analytics;
    check("analytics counts tracked page views", a.traffic.last30.pageViews >= 3 && a.traffic.today.visitors >= 1, JSON.stringify(a.traffic.today));
    check("analytics funnel + top searches real", a.funnel30.orders >= 1 && a.topSearches.some((x) => x.name === "sneakers"), JSON.stringify(a.topSearches));
    check("analytics trust counts reviews by type", a.trust.customerReviews >= 1 && a.trust.verifiedReviews >= 1, JSON.stringify(a.trust));
    check("analytics completed order value labelled", typeof a.orders.completedOrderValue30 === "number" && /not platform revenue/.test(a.note));
    // sub-admin (buyerB was promoted earlier) cannot see analytics
    r = await buyerB("/api/admin/analytics");
    check("sub-admin analytics 403 (full admin only)", r.status === 403, `got ${r.status}`);
    // admin review moderation
    r = await admin("/api/admin/reviews");
    const cust = r.data.reviews.find((x) => x.kind === "customer");
    check("admin sees reviews with kind labels", !!cust);
    r = await admin(`/api/admin/reviews/${cust.id}`, { method: "DELETE", body: { reason: "E2E cleanup" } });
    check("admin removes review", r.status === 200);
    r = await admin("/api/admin/audit");
    check("review removal audit-logged", r.data.auditLog.some((x) => x.action === "review.remove"));
  }
}

// --- admin link visibility data ---
{
  r = await buyer("/api/bootstrap");
  check("normal user has no adminRole (no Admin link)", !r.data.user.adminRole);
  if (CLAIM) {
    r = await admin("/api/bootstrap");
    check("full admin bootstrap exposes adminRole for Admin link", r.data.user.adminRole === "full_admin");
    r = await buyerB("/api/bootstrap");
    check("sub-admin bootstrap exposes adminRole for Admin link", r.data.user.adminRole === "sub_admin");
  }
}


// --- seller response time + last active (bucketed, private exact times) ---
{
  const anon4 = client();
  r = await anon4(`/api/stores/${store.slug}`);
  const resp = r.data.store.response;
  check("storefront exposes bucketed response label", !!resp && typeof resp.label === "string" && /Usually responds/.test(resp.label), JSON.stringify(resp));
  check("public response has labels only (no exact times/counts)",
    !!resp && Object.keys(resp).sort().join(",") === "isNewSeller,label,lastActiveLabel"
    && !JSON.stringify(resp).includes("T"), JSON.stringify(resp));
  check("last active is a bucketed label", !!resp && /Active/.test(resp.lastActiveLabel || ""), JSON.stringify(resp));
  r = await anon4(`/api/products/${product.id}`);
  check("product page seller card has response label", /Usually responds/.test(r.data.store?.response?.label || ""), JSON.stringify(r.data.store?.response));
  check("product card data has storeResponse", /Usually responds/.test(r.data.product?.storeResponse?.label || ""));
  r = await seller("/api/seller/dashboard");
  check("seller dashboard shows own response stats",
    r.data.response && r.data.response.sampleSize >= 3 && typeof r.data.response.medianMinutes === "number",
    JSON.stringify(r.data.response));
  r = await seller("/api/bootstrap");
  check("bootstrap never exposes raw lastActiveAt", !("lastActiveAt" in (r.data.user || {})));
  // brand-new seller: honest "New seller", no invented label
  const fresh = client();
  const freshEmail = `fresh${stamp}@example.com`;
  r = await fresh("/api/auth/register", { method: "POST", body: { name: "Fresh Seller", email: freshEmail, password: "password123", role: "seller", campusId: "lasustech" } });
  await verifyWithOutbox(fresh, freshEmail);
  r = await fresh("/api/stores", { method: "POST", body: { name: `Fresh Store ${stamp}`, category: "Other", campusId: "lasustech", description: "New here" } });
  const freshSlug = r.data.store?.slug;
  r = await anon4(`/api/stores/${freshSlug}`);
  check("new seller shows New seller, no fake response stats",
    r.data.store?.response?.label === null && r.data.store?.response?.isNewSeller === true,
    JSON.stringify(r.data.store?.response));
}



// --- onboarding checklist, founding/featured, digest, backup ---
{
  // checklist derives from real state (test seller: store + 2 products by now)
  r = await seller("/api/seller/dashboard");
  const ob = r.data.onboarding;
  check("dashboard onboarding checklist present", !!ob && ob.total === 7 && Array.isArray(ob.steps), JSON.stringify(ob));
  check("checklist steps reflect real state",
    ob.steps.find((x) => x.key === "create_store").done === true &&
    ob.steps.find((x) => x.key === "first_product").done === true &&
    typeof ob.percent === "number" && ob.doneCount >= 2, JSON.stringify(ob.steps));
  check("dashboard founding status for early store",
    r.data.founding?.isFounding === true && r.data.founding.rank >= 1 && r.data.founding.limit === 50,
    JSON.stringify(r.data.founding));
  // share marking + dismiss/undismiss
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "shared" } });
  check("sharing link marks checklist step", r.data.onboarding.steps.find((x) => x.key === "share_link").done === true);
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "dismiss" } });
  check("checklist dismiss remembered", r.data.onboarding.dismissed === true);
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "undismiss" } });
  check("checklist undismiss works", r.data.onboarding.dismissed === false);
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "bogus" } });
  check("unknown onboarding action 400", r.status === 400, `got ${r.status}`);
  // skippable optional steps (2026-12-26 UX): skip/unskip, required steps refuse
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "skip", step: "notifications" } });
  check("skip optional step remembered", r.status === 200 &&
    r.data.onboarding.steps.find((x) => x.key === "notifications").skipped === true &&
    r.data.onboarding.steps.find((x) => x.key === "notifications").optional === true, JSON.stringify(r.data));
  check("skipped step is not next step", r.data.onboarding.nextStep?.key !== "notifications");
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "skip", step: "create_store" } });
  check("required step cannot be skipped", r.status === 400, `got ${r.status}`);
  r = await seller("/api/me/onboarding", { method: "POST", body: { action: "unskip", step: "notifications" } });
  check("unskip restores step", r.status === 200 &&
    r.data.onboarding.steps.find((x) => x.key === "notifications").skipped === false);
  // dashboard exposes both share links for the sheet UI
  r = await seller("/api/seller/dashboard");
  check("dashboard store+review links present",
    r.data.storeLink === `https://vibemarket.com.ng/store/${store.slug}` &&
    r.data.reviewLink === `https://vibemarket.com.ng/review/${store.slug}`, JSON.stringify({ s: r.data.storeLink, r: r.data.reviewLink }));
  // founding badge public on storefront + product + home
  const anon5 = client();
  r = await anon5(`/api/stores/${store.slug}`);
  check("storefront data founding badge", r.data.store.founding === true && r.data.store.foundingRank >= 1, JSON.stringify(r.data.store.founding));
  r = await anon5(`/api/products/${product.id}`);
  check("product data storeFounding", r.data.product.storeFounding === true && r.data.store.founding === true);
  r = await anon5("/api/home");
  check("home founding summary", r.data.founding.limit === 50 && r.data.founding.foundingCount >= 1 && Array.isArray(r.data.featuredStores));
  // backup + digest auth: normal user and anonymous blocked
  r = await anon5("/api/admin/backup/export?format=json");
  check("backup export unauthenticated 401", r.status === 401, `got ${r.status}`);
  r = await buyer("/api/admin/backup");
  check("normal user backup 403", r.status === 403, `got ${r.status}`);
  r = await buyer("/api/admin/digest/send", { method: "POST", body: {} });
  check("normal user digest send 403", r.status === 403, `got ${r.status}`);
  r = await anon5("/api/cron/seller-digest", { method: "POST", body: {} });
  check("cron digest without secret blocked", [401, 503].includes(r.status), `got ${r.status}`);
  if (CLAIM) {
    // sub-admin blocked from backup/digest/featured controls
    r = await buyerB("/api/admin/backup");
    check("sub-admin backup 403 (full admin only)", r.status === 403, `got ${r.status}`);
    r = await buyerB(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { action: "feature" } });
    check("sub-admin feature store 403", r.status === 403, `got ${r.status}`);
    // featured flow
    r = await admin(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { action: "feature" } });
    check("full admin features store", r.status === 200 && r.data.featured === true, JSON.stringify(r.data));
    r = await anon5("/api/home");
    check("featured store + products on home data",
      r.data.featuredStores.some((x) => x.id === store.id) && r.data.featuredProducts.length >= 1,
      JSON.stringify(r.data.featuredStores.map((x) => x.slug)));
    // founding revoke + grant round-trip
    r = await admin(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { action: "revoke_founding" } });
    check("admin revokes founding", r.status === 200 && r.data.founding === false);
    r = await anon5(`/api/stores/${store.slug}`);
    check("revoked founding badge gone publicly", r.data.store.founding === false);
    r = await admin(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { action: "reset_founding" } });
    check("admin resets founding to automatic", r.status === 200 && r.data.founding === true);
    r = await admin("/api/admin/stores");
    check("admin stores founding summary x/50", r.data.founding.limit === 50 && r.data.founding.foundingCount >= 1,
      JSON.stringify(r.data.founding));
    // digest: forced send, then dedupe on normal send
    r = await admin("/api/admin/digest/send", { method: "POST", body: { force: true } });
    check("admin sends seller digest", r.status === 200 && r.data.digestsSent >= 1, JSON.stringify(r.data));
    r = await seller("/api/notifications");
    check("seller received weekly summary notification",
      r.data.notifications.some((n) => /weekly VibeMarket summary/i.test(n.title)),
      JSON.stringify(r.data.notifications.slice(0, 3).map((n) => n.title)));
    if (OUTBOX) check("digest email captured in outbox",
      outboxMail(`seller${stamp}@test.ng`).some((m) => /weekly VibeMarket summary/i.test(m.subject)));
    r = await admin("/api/admin/digest/send", { method: "POST", body: {} });
    check("digest dedupe: second normal send sends none", r.status === 200 && r.data.digestsSent === 0, JSON.stringify(r.data));
    // opt-out honoured even when forced
    r = await seller2("/api/me", { method: "PATCH", body: { sellerDigest: false } });
    check("seller can opt out of digest", r.status === 200 && r.data.user.sellerDigest === false, JSON.stringify(r.data.user));
    r = await seller2("/api/notifications");
    const seller2DigestsBefore = r.data.notifications.filter((n) => /weekly VibeMarket summary/i.test(n.title)).length;
    r = await admin("/api/admin/digest/send", { method: "POST", body: { force: true } });
    r = await seller2("/api/notifications");
    check("opted-out seller gets no forced digest",
      r.data.notifications.filter((n) => /weekly VibeMarket summary/i.test(n.title)).length === seller2DigestsBefore);
    await seller2("/api/me", { method: "PATCH", body: { sellerDigest: true } });
    // backup meta + JSON export content, secrets excluded
    r = await admin("/api/admin/backup");
    check("admin backup meta counts + size", r.status === 200 && r.data.backup.counts.users >= 3 &&
      r.data.backup.storageBytes > 0, JSON.stringify(r.data.backup));
    r = await admin("/api/admin/backup/export?format=json");
    check("backup JSON download headers", r.status === 200 &&
      /attachment; filename="vibemarket-backup-/.test(r.headers.get("content-disposition") || ""),
      r.headers.get("content-disposition"));
    check("backup JSON has data, no secrets",
      r.data.meta?.app === "VibeMarket" && r.data.users.length >= 3 &&
      !r.text.includes("passwordHash") && !r.text.includes("scrypt:") &&
      !r.text.includes("verifyCodeHash") && !r.text.includes("resetTokenHash") &&
      !r.text.includes("documentDataUrl"), r.text.slice(0, 200));
    r = await admin("/api/admin/backup/export?format=csv&kind=users");
    check("users CSV export", r.status === 200 && r.text.startsWith("id,name,email") &&
      !r.text.includes("passwordHash"), r.text.slice(0, 120));
    r = await admin("/api/admin/backup/export?format=csv&kind=orders");
    check("orders CSV export", r.status === 200 && r.text.startsWith("id,reference,productName"));
    r = await admin("/api/admin/backup/export?format=csv&kind=bogus");
    check("bogus CSV kind 400", r.status === 400, `got ${r.status}`);
    r = await admin("/api/admin/backup");
    check("last backup time recorded", !!r.data.backup.lastBackupAt);
    r = await admin("/api/admin/audit");
    check("backup + digest + featured audit-logged",
      ["backup.export", "digest.send", "store.feature"].every((a) => r.data.auditLog.some((x) => x.action === a)),
      JSON.stringify(r.data.auditLog.slice(0, 5).map((x) => x.action)));
  }
}

console.log(results.join("\n"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
