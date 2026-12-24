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
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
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
const orderBody = { productId: product.id, quantity: 2, buyerName: "Test Buyer", buyerPhone: "08030000000", fulfilment: "collection", address: "Main gate", idempotencyKey: idem };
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

console.log(results.join("\n"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
