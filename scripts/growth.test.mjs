// Unit tests: founding sellers, onboarding checklist, seller digest /
// inactivity, admin backup export. Compiles TS helpers, asserts directly.
import { execSync } from "node:child_process";
import assert from "node:assert";
execSync("npx tsc src/lib/growth.ts src/lib/trust.ts src/lib/types.ts --outDir /tmp/growth-test --module nodenext --target es2022 --moduleResolution nodenext",
  { stdio: "inherit" });
const g = await import("/tmp/growth-test/growth.js");

const day = 86_400_000;
const t0 = Date.parse("2026-12-25T10:00:00.000Z");
const iso = (ms) => new Date(ms).toISOString();
const store = (i, extra = {}) => ({ id: `s${i}`, ownerId: `u${i}`, name: `Store ${i}`, slug: `store-${i}`,
  description: "", category: "Other", campusId: "lasustech", isAvailable: true, verified: false,
  createdAt: iso(t0 + i * 1000), updatedAt: iso(t0 + i * 1000), ...extra });
const baseDb = (over = {}) => ({ users: [], campuses: [], stores: [], products: [], orders: [],
  notifications: [], savedProducts: [], reports: [], verificationSubmissions: [], reviews: [],
  buyerReviews: [], productViews: [], conversations: [], messages: [], auditLog: [],
  pushSubscriptions: [], analyticsEvents: [], settings: {}, ...over });

// --- founding: first 50 by creation order, overrides ---
{
  const stores = Array.from({ length: 55 }, (_, i) => store(i + 1)).reverse(); // shuffled input
  const db = baseDb({ stores });
  assert.equal(g.foundingRank(db, "s1"), 1);
  assert.equal(g.foundingRank(db, "s55"), 55);
  assert.equal(g.isFoundingStore(db, stores.find((s) => s.id === "s50")), true);
  assert.equal(g.isFoundingStore(db, stores.find((s) => s.id === "s51")), false);
  assert.deepEqual(g.foundingSummary(db), { limit: 50, foundingCount: 50, spotsRemaining: 0, totalStores: 55 });
  // revoke #1: does not auto-promote #51
  const db2 = baseDb({ stores: stores.map((s) => s.id === "s1" ? { ...s, foundingOverride: false } : s) });
  assert.equal(g.isFoundingStore(db2, db2.stores.find((s) => s.id === "s1")), false);
  assert.equal(g.isFoundingStore(db2, db2.stores.find((s) => s.id === "s51")), false);
  assert.equal(g.foundingSummary(db2).foundingCount, 49);
  // grant beyond 50
  const db3 = baseDb({ stores: stores.map((s) => s.id === "s55" ? { ...s, foundingOverride: true } : s) });
  assert.equal(g.isFoundingStore(db3, db3.stores.find((s) => s.id === "s55")), true);
  // spots remaining with few stores
  assert.equal(g.foundingSummary(baseDb({ stores: [store(1), store(2)] })).spotsRemaining, 48);
}

// --- onboarding checklist derivation ---
{
  const user = { id: "u1", name: "Seller", email: "s@test.ng", role: "seller", campusId: "lasustech", createdAt: iso(t0) };
  let db = baseDb({ users: [user] });
  let c = g.onboardingChecklist(db, user, { emailVerified: false, pushDevices: 0 });
  assert.equal(c.doneCount, 0); assert.equal(c.percent, 0);
  assert.equal(c.nextStep.key, "verify_email"); assert.equal(c.complete, false);
  c = g.onboardingChecklist(db, user, { emailVerified: true, pushDevices: 0 });
  assert.equal(c.nextStep.key, "create_store");
  const st = store(1, { ownerId: "u1", logoUrl: "data:image/png;base64,x", description: "Quality sneakers on campus" });
  const prod = (i) => ({ id: `p${i}`, storeId: "s1", sellerId: "u1", name: `P${i}`, description: "",
    price: 1000, category: "Other", images: [], stock: null, isAvailable: true, campusId: "lasustech",
    views: 0, createdAt: iso(t0), updatedAt: iso(t0) });
  db = baseDb({ users: [user], stores: [st], products: [prod(1), prod(2)] });
  c = g.onboardingChecklist(db, user, { emailVerified: true, pushDevices: 0 });
  assert.equal(c.steps.find((s) => s.key === "store_profile").done, true);
  assert.equal(c.steps.find((s) => s.key === "first_product").done, true);
  assert.equal(c.steps.find((s) => s.key === "three_products").done, false);
  assert.equal(c.nextStep.key, "three_products");
  const doneUser = { ...user, onboarding: { sharedLinkAt: iso(t0) } };
  db = baseDb({ users: [doneUser], stores: [st], products: [prod(1), prod(2), prod(3)] });
  c = g.onboardingChecklist(db, doneUser, { emailVerified: true, pushDevices: 1 });
  assert.equal(c.complete, true); assert.equal(c.percent, 100); assert.equal(c.nextStep, null);
  const dismissed = g.onboardingChecklist(db, { ...doneUser, onboarding: { dismissedAt: iso(t0) } },
    { emailVerified: true, pushDevices: 1 });
  assert.equal(dismissed.dismissed, true);
  // skippable optional steps never lock progress
  const skipUser = { ...user, onboarding: { skippedSteps: ["store_profile", "three_products", "share_link", "notifications"] } };
  const bareStore = store(9, { ownerId: "u1" });
  db = baseDb({ users: [skipUser], stores: [bareStore], products: [prod(1)] });
  c = g.onboardingChecklist(db, skipUser, { emailVerified: true, pushDevices: 0 });
  assert.equal(c.steps.find((x) => x.key === "store_profile").skipped, true);
  assert.equal(c.steps.find((x) => x.key === "store_profile").optional, true);
  assert.equal(c.steps.find((x) => x.key === "verify_email").optional, false);
  assert.equal(c.nextStep, null); assert.equal(c.complete, true);
}

// --- digest stats, due sellers, inactivity ---
{
  const seller = { id: "u1", name: "Seller", email: "s@test.ng", role: "seller", campusId: "lasustech",
    createdAt: iso(t0 - 30 * day), lastActiveAt: iso(t0 - day) };
  const st = store(1, { ownerId: "u1", createdAt: iso(t0 - 30 * day), logoUrl: "x", description: "Quality sneakers on campus" });
  const prod = { id: "p1", storeId: "s1", sellerId: "u1", name: "Shoes", description: "", price: 1000,
    category: "Other", images: [], stock: null, isAvailable: true, campusId: "lasustech", views: 9,
    createdAt: iso(t0 - 20 * day), updatedAt: iso(t0 - 20 * day) };
  const db = baseDb({ users: [seller], stores: [st], products: [prod],
    productViews: [
      { id: "v1", productId: "p1", createdAt: iso(t0 - day) },
      { id: "v2", productId: "p1", createdAt: iso(t0 - 2 * day) },
      { id: "v3", productId: "p1", createdAt: iso(t0 - 9 * day) }, // outside window
    ],
    analyticsEvents: [{ id: "a1", day: "2026-12-24", pathType: "store", storeId: "s1",
      referrerType: "direct", visitorHash: "h", createdAt: iso(t0 - day) }],
    conversations: [{ id: "c1", buyerId: "b1", sellerId: "u1", storeId: "s1", createdAt: iso(t0 - day), lastMessageAt: iso(t0 - day) }],
    messages: [{ id: "m1", conversationId: "c1", senderId: "b1", text: "hi", isRead: false, createdAt: iso(t0 - day) }],
    orders: [{ id: "o1", reference: "VM-1", productId: "p1", storeId: "s1", buyerId: "b1", sellerId: "u1",
      productName: "Shoes", unitPrice: 1000, quantity: 1, total: 1000, buyerName: "B", buyerPhone: "0",
      fulfilment: "collection", status: "completed", idempotencyKey: "k", statusHistory: [],
      createdAt: iso(t0 - day), updatedAt: iso(t0 - day) }],
    reviews: [{ id: "r1", storeId: "s1", buyerId: "b1", rating: 5, text: "good", kind: "customer", createdAt: iso(t0 - day) }],
  });
  const d = g.sellerDigest(db, "u1", t0);
  assert.equal(d.productViews, 2); assert.equal(d.storeVisits, 1);
  assert.equal(d.messages, 1); assert.equal(d.orders, 1);
  assert.equal(d.completedOrders, 1); assert.equal(d.newReviews, 1);
  assert.equal(d.hasActivity, true); assert.ok(d.tip.length > 10);
  assert.match(g.digestText(d).message, /2 product views/);
  // zero activity labelled honestly
  const quiet = g.sellerDigest(baseDb({ users: [seller], stores: [st], products: [prod] }), "u1", t0);
  assert.equal(quiet.hasActivity, false);
  assert.match(g.digestText(quiet).message, /no views, messages or orders/);
  // due: never sent -> due; sent yesterday -> not due; opted out -> not due
  assert.equal(g.sellersDueDigest(db, t0).length, 1);
  assert.equal(g.sellersDueDigest(baseDb({ ...db, users: [{ ...seller, lastDigestAt: iso(t0 - day) }] }), t0).length, 0);
  assert.equal(g.sellersDueDigest(baseDb({ ...db, users: [{ ...seller, notificationPrefs: { sellerDigest: false } }] }), t0).length, 0);
  // inactivity: active yesterday -> no; inactive 20 days with products -> yes; nudged recently -> no
  assert.equal(g.sellersDueInactivityNudge(db, t0).length, 0);
  const inactive = { ...seller, lastActiveAt: iso(t0 - 20 * day) };
  const dbIn = baseDb({ users: [inactive], stores: [{ ...st, createdAt: iso(t0 - 30 * day) }],
    products: [{ ...prod, createdAt: iso(t0 - 20 * day) }] });
  assert.equal(g.sellersDueInactivityNudge(dbIn, t0).length, 1);
  assert.equal(g.sellersDueInactivityNudge(baseDb({ ...dbIn,
    users: [{ ...inactive, lastInactivityNudgeAt: iso(t0 - 3 * day) }] }), t0).length, 0);
  // no products -> no nudge
  assert.equal(g.sellersDueInactivityNudge(baseDb({ users: [inactive], stores: [st] }), t0).length, 0);
}

// --- backup export: secrets stripped, CSV escaping ---
{
  const db = baseDb({
    users: [{ id: "u1", name: 'Ada, "Chief"', email: "a@test.ng", passwordHash: "scrypt:secret",
      resetTokenHash: "RESETSECRET123", verifyCodeHash: "CODESECRET123", role: "seller", campusId: "lasustech", createdAt: iso(t0) }],
    stores: [store(1)],
    products: [{ id: "p1", storeId: "s1", sellerId: "u1", name: "Shoes", description: "", price: 1000,
      category: "Other", images: ["data:image/png;base64,AAAA"], stock: null, isAvailable: true,
      campusId: "lasustech", views: 1, createdAt: iso(t0), updatedAt: iso(t0) }],
    orders: [{ id: "o1", reference: "VM-1", productId: "p1", storeId: "s1", buyerId: "b1", sellerId: "u1",
      productName: "Shoes", productImage: "data:image/png;base64,BBBB", unitPrice: 1000, quantity: 1,
      total: 1000, buyerName: "B", buyerPhone: "080", fulfilment: "collection", status: "completed",
      paymentProof: { dataUrl: "data:image/png;base64,CCCC", uploadedAt: iso(t0) },
      idempotencyKey: "k", statusHistory: [], createdAt: iso(t0), updatedAt: iso(t0) }],
    verificationSubmissions: [{ id: "vs1", userId: "u1", documentType: "Student ID",
      documentDataUrl: "data:image/png;base64,DDDD", status: "pending", createdAt: iso(t0) }],
    messages: [{ id: "m1", conversationId: "c1", senderId: "u1", text: "hi",
      imageDataUrl: "data:image/png;base64,EEEE", isRead: false, createdAt: iso(t0) }],
  });
  const exp = g.buildBackupExport(db, iso(t0));
  const text = JSON.stringify(exp);
  for (const secret of ["scrypt:secret", "RESETSECRET123", "CODESECRET123", "data:image/png;base64,AAAA", "BBBB", "CCCC", "DDDD", "EEEE"])
    assert.ok(!text.includes(secret), `export must not contain ${secret}`);
  assert.equal(exp.meta.counts.users, 1);
  assert.equal(exp.products[0].imageCount, 1);
  assert.equal(exp.orders[0].paymentProof.uploadedAt, iso(t0));
  const csv = g.backupCsv(db, "users");
  assert.match(csv, /"Ada, ""Chief"""/);
  assert.ok(!csv.includes("passwordHash"));
  assert.match(g.backupCsv(db, "stores"), /founding/);
  assert.match(g.backupCsv(db, "orders"), /VM-1/);
}

console.log("growth unit tests: all pass");
