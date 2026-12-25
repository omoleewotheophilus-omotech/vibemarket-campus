// Unit tests: two-way blind reviews (reveal logic + buyer rating maths).
// Compiles the TS helpers with the project's TypeScript, then asserts
// with injected time.
import { execSync } from "node:child_process";
import assert from "node:assert";
execSync("npx tsc src/lib/trust.ts src/lib/types.ts --outDir /tmp/two-way-reviews-test --module nodenext --target es2022 --moduleResolution nodenext",
  { stdio: "inherit" });
const trust = await import("/tmp/two-way-reviews-test/trust.js");

const completedAt = "2026-12-25T10:00:00.000Z";
const t0 = Date.parse(completedAt);
const order = { id: "o1", buyerId: "buyer1", sellerId: "seller1", status: "completed",
  statusHistory: [{ status: "completed", at: completedAt, by: "buyer1" }],
  createdAt: completedAt, updatedAt: completedAt };
const sellerRev = { id: "r1", orderId: "o1", storeId: "s1", buyerId: "buyer1",
  rating: 5, text: "Great", kind: "verified_order", blind: true, createdAt: completedAt };
const buyerRev = { id: "br1", orderId: "o1", storeId: "s1", sellerId: "seller1",
  buyerId: "buyer1", rating: 4, text: "On time", tags: ["Showed up on time"], createdAt: completedAt };
const db = (reviews, buyerReviews, orders = [order]) =>
  ({ reviews, buyerReviews, orders, users: [], conversations: [], messages: [] });

// reveal date = completion + 7 days
assert.equal(trust.reviewRevealAt(order), "2027-01-01T10:00:00.000Z");
assert.equal(trust.orderCompletedAt(order), completedAt);

// only one side submitted: blind before 7 days, revealed at/after 7 days
let d = db([sellerRev], []);
assert.equal(trust.orderReviewsRevealed(d, order, t0 + 1000), false);
assert.equal(trust.isReviewVisible(d, sellerRev, t0 + 1000), false);
assert.equal(trust.orderReviewsRevealed(d, order, t0 + trust.REVIEW_REVEAL_MS - 1), false);
assert.equal(trust.orderReviewsRevealed(d, order, t0 + trust.REVIEW_REVEAL_MS), true);
assert.equal(trust.isReviewVisible(d, sellerRev, t0 + trust.REVIEW_REVEAL_MS), true);

// both submitted: revealed immediately
d = db([sellerRev], [buyerRev]);
assert.equal(trust.orderReviewsRevealed(d, order, t0 + 1000), true);
assert.equal(trust.isReviewVisible(d, sellerRev, t0 + 1000), true);
assert.equal(trust.isBuyerReviewRevealed(d, buyerRev, t0 + 1000), true);

// legacy + customer reviews always visible
const legacy = { ...sellerRev, id: "r0", blind: undefined };
assert.equal(trust.isReviewVisible(db([legacy], []), legacy, t0), true);
const customer = { ...sellerRev, id: "r2", orderId: undefined, kind: "customer", blind: undefined };
assert.equal(trust.isReviewVisible(db([customer], []), customer, t0), true);

// buyer rating: blind excluded, revealed averaged, new buyer honest
d = db([], [buyerRev]);
assert.deepEqual(trust.buyerRating(d, "buyer1", t0 + 1000),
  { rating: null, count: 0, isNewBuyer: true });
assert.deepEqual(trust.buyerRating(d, "buyer1", t0 + trust.REVIEW_REVEAL_MS),
  { rating: 4, count: 1, isNewBuyer: false });
const order2 = { ...order, id: "o2" };
const buyerRev2 = { ...buyerRev, id: "br2", orderId: "o2", rating: 5 };
d = db([sellerRev], [buyerRev, buyerRev2], [order, order2]);
// o1 both submitted (revealed, 4 stars); o2 blind until 7 days (5 stars excluded)
assert.deepEqual(trust.buyerRating(d, "buyer1", t0 + 1000),
  { rating: 4, count: 1, isNewBuyer: false });
assert.deepEqual(trust.buyerRating(d, "buyer1", t0 + trust.REVIEW_REVEAL_MS),
  { rating: 4.5, count: 2, isNewBuyer: false });
assert.deepEqual(trust.buyerRating(d, "nobody", t0),
  { rating: null, count: 0, isNewBuyer: true });

console.log("two-way-reviews unit tests: all passed");
