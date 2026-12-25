import type { DB, Review } from "./types";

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
