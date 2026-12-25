import type { BuyerReview, DB, Order, Review } from "./types";

/** Review weighting: a verified-order review counts twice a customer review
 *  left via a seller's shareable link. Shown in small print wherever the
 *  overall rating appears. */
export const reviewWeight = (r: Review) => (r.kind === "customer" ? 1 : 2);

export interface ReviewSummary {
  rating: number | null; total: number;
  verifiedCount: number; customerCount: number;
}
export function reviewSummary(reviews: Review[]): ReviewSummary {
  const verified = reviews.filter((r) => r.kind !== "customer");
  const customer = reviews.filter((r) => r.kind === "customer");
  const wsum = reviews.reduce((a, r) => a + reviewWeight(r), 0);
  return {
    rating: wsum ? Math.round((reviews.reduce((a, r) => a + r.rating * reviewWeight(r), 0) / wsum) * 10) / 10 : null,
    total: reviews.length, verifiedCount: verified.length, customerCount: customer.length,
  };
}

/* ---------- two-way blind reviews ----------
 * After a completed order, buyer reviews seller and seller reviews buyer.
 * Neither side sees the other's review (or its effect on ratings) until
 * BOTH have submitted OR 7 days after completion, whichever comes first.
 * This prevents revenge reviews. Customer-link reviews and legacy
 * verified-order reviews (blind undefined) stay visible immediately. */
export const REVIEW_REVEAL_MS = 7 * 86_400_000;

export function orderCompletedAt(order: Order): string | null {
  const entry = [...(order.statusHistory || [])].reverse()
    .find((h) => h.status === "completed");
  return entry?.at || (order.status === "completed" ? order.updatedAt : null);
}
/** When blind reviews for this order auto-reveal (completedAt + 7 days). */
export function reviewRevealAt(order: Order): string | null {
  const done = orderCompletedAt(order);
  if (!done) return null;
  const ms = Date.parse(done);
  return Number.isFinite(ms) ? new Date(ms + REVIEW_REVEAL_MS).toISOString() : null;
}
export const sellerReviewFor = (db: DB, orderId: string) =>
  db.reviews.find((r) => r.orderId === orderId && r.kind !== "customer");
export const buyerReviewFor = (db: DB, orderId: string) =>
  (db.buyerReviews || []).find((r) => r.orderId === orderId);

/** True once both sides submitted or the 7-day window has passed. */
export function orderReviewsRevealed(db: DB, order: Order, nowMs: number = Date.now()): boolean {
  if (sellerReviewFor(db, order.id) && buyerReviewFor(db, order.id)) return true;
  const at = reviewRevealAt(order);
  return !!at && nowMs >= Date.parse(at);
}
/** Is this buyer->seller review public/counted yet? */
export function isReviewVisible(db: DB, r: Review, nowMs: number = Date.now()): boolean {
  if (r.kind === "customer" || !r.blind) return true;
  if (r.revealedAt) return true;
  const order = r.orderId ? db.orders.find((o) => o.id === r.orderId) : undefined;
  return order ? orderReviewsRevealed(db, order, nowMs) : true;
}
/** Is this seller->buyer review revealed to the buyer / counted yet? */
export function isBuyerReviewRevealed(db: DB, r: BuyerReview, nowMs: number = Date.now()): boolean {
  if (r.revealedAt) return true;
  const order = db.orders.find((o) => o.id === r.orderId);
  return order ? orderReviewsRevealed(db, order, nowMs) : false;
}
/** Public store/product reviews only — blind order reviews excluded. */
export const visibleReviews = (db: DB, reviews: Review[], nowMs: number = Date.now()) =>
  reviews.filter((r) => isReviewVisible(db, r, nowMs));

export interface BuyerRating { rating: number | null; count: number; isNewBuyer: boolean }
/** Buyer rating from REVEALED seller reviews only. Seller-facing and
 *  self-facing only — never shown on public storefronts/product pages. */
export function buyerRating(db: DB, buyerId: string, nowMs: number = Date.now()): BuyerRating {
  const mine = (db.buyerReviews || []).filter((r) => r.buyerId === buyerId
    && isBuyerReviewRevealed(db, r, nowMs));
  return {
    rating: mine.length
      ? Math.round((mine.reduce((a, r) => a + r.rating, 0) / mine.length) * 10) / 10
      : null,
    count: mine.length, isNewBuyer: mine.length === 0,
  };
}

export interface Reliability {
  completedOrders: number; cancelledAfterConfirm: number; noShows: number;
  /** True after repeated no-shows / confirmed-meetup cancellations. */
  warning: boolean;
}
/** Reliability from real order history only — no invented scores. */
export function reliability(db: DB, userId: string): Reliability {
  const mine = db.orders.filter((o) => o.buyerId === userId || o.sellerId === userId);
  const completedOrders = mine.filter((o) => o.status === "completed").length;
  const cancelledAfterConfirm = mine.filter((o) => o.cancelledAfterConfirm && o.cancelledBy === userId).length;
  const noShows = mine.filter((o) => o.noShow?.against === userId).length;
  return { completedOrders, cancelledAfterConfirm, noShows,
    warning: noShows >= 2 || cancelledAfterConfirm >= 3 };
}

/* ---------- seller response time + last active ----------
 * Computed server-side from real timestamps only:
 *  - first response per buyer-initiated conversation (buyer's first
 *    message -> seller's first reply), and
 *  - order acceptance time (order placed -> seller accepted).
 * Median over the last 30 days; nothing is shown publicly until there are
 * at least RESPONSE_MIN_SAMPLE samples, so new sellers never get invented
 * stats. Public output is bucketed labels only — exact activity/response
 * timestamps are never exposed. */
export const RESPONSE_WINDOW_MS = 30 * 86_400_000;
export const RESPONSE_MIN_SAMPLE = 3;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Bucketed public label for a median response time in minutes. */
export function responseBucket(medianMinutes: number): string {
  if (medianMinutes <= 15) return "Usually responds within a few minutes";
  if (medianMinutes <= 60) return "Usually responds within ~1 hour";
  if (medianMinutes <= 240) return "Usually responds within a few hours";
  if (medianMinutes <= 1440) return "Usually responds within a day";
  if (medianMinutes <= 2880) return "Usually responds within 1–2 days";
  return "Usually responds within a few days";
}

/** Bucketed last-active label; never an exact timestamp. */
export function lastActiveBucket(lastActiveAt: string | undefined, nowMs: number = Date.now()): string | null {
  if (!lastActiveAt) return null;
  const ms = Date.parse(lastActiveAt);
  if (!Number.isFinite(ms)) return null;
  const diff = nowMs - ms;
  if (diff < 15 * 60_000) return "Active now";
  if (diff < 60 * 60_000) return "Active in the last hour";
  if (diff < 24 * 3_600_000) return "Active today";
  if (diff < 48 * 3_600_000) return "Active yesterday";
  if (diff < 7 * 86_400_000) return "Active this week";
  return "Active a while ago";
}

export interface SellerResponse {
  /** Bucketed public label, null until enough samples. */
  label: string | null;
  sampleSize: number;
  /** Exact median — only ever sent to the seller themselves. */
  medianMinutes: number | null;
  lastActiveLabel: string | null;
}

export function sellerResponse(db: DB, sellerId: string, nowMs: number = Date.now()): SellerResponse {
  const since = nowMs - RESPONSE_WINDOW_MS;
  const samples: number[] = [];
  for (const c of db.conversations) {
    if (c.sellerId !== sellerId) continue;
    const msgs = db.messages.filter((m) => m.conversationId === c.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const firstBuyer = msgs.find((m) => m.senderId === c.buyerId);
    if (!firstBuyer) continue;
    const start = Date.parse(firstBuyer.createdAt);
    if (!Number.isFinite(start) || start < since) continue;
    const firstReply = msgs.find((m) => m.senderId === sellerId && Date.parse(m.createdAt) >= start);
    if (!firstReply) continue;
    const mins = (Date.parse(firstReply.createdAt) - start) / 60_000;
    if (mins >= 0) samples.push(mins);
  }
  for (const o of db.orders) {
    if (o.sellerId !== sellerId) continue;
    const start = Date.parse(o.createdAt);
    if (!Number.isFinite(start) || start < since) continue;
    const accepted = (o.statusHistory || []).find((h) => h.status === "accepted" && h.by === sellerId);
    if (!accepted) continue;
    const mins = (Date.parse(accepted.at) - start) / 60_000;
    if (mins >= 0) samples.push(mins);
  }
  const med = median(samples);
  const seller = db.users.find((u) => u.id === sellerId);
  return {
    label: samples.length >= RESPONSE_MIN_SAMPLE && med !== null ? responseBucket(med) : null,
    sampleSize: samples.length,
    medianMinutes: med === null ? null : Math.round(med),
    lastActiveLabel: lastActiveBucket(seller?.lastActiveAt, nowMs),
  };
}

/** Public shape for storefronts/product pages/seller cards: labels only,
 *  no sample counts, no exact times. New stores say "New seller". */
export function publicSellerResponse(db: DB, store: { ownerId: string; createdAt: string },
  nowMs: number = Date.now()) {
  const r = sellerResponse(db, store.ownerId, nowMs);
  const storeAgeDays = (nowMs - Date.parse(store.createdAt)) / 86_400_000;
  return {
    label: r.label,
    lastActiveLabel: r.lastActiveLabel,
    isNewSeller: !r.label && storeAgeDays <= 30,
  };
}
