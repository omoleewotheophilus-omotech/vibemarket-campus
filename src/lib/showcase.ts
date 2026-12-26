/**
 * Fair hero-showcase rotation (2026-12-26).
 *
 * Goal: every seller — especially a brand-new one — gets seen in the
 * homepage hero, even when there are 200+ listings from 50 sellers.
 *
 * How it works, in plain words:
 * 1. Products are grouped by store. The rotation is built in rounds:
 *    round 1 takes at most ONE product from each store, round 2 takes a
 *    second product from each store, and so on. A store with 40 listings
 *    can never fill the hero while another store waits — in every cycle
 *    each store appears the same number of times.
 * 2. Inside each round, stores are ordered by a fairness score for their
 *    product in that round: a listing under 24 hours old gets the biggest
 *    boost, then under 7 days, then under 30 days; a store opened in the
 *    last 14 days gets an extra new-seller boost. Both boosts decay with
 *    age, so yesterday's new seller makes room for today's. Popularity
 *    (views) counts only a little, capped, so big stores cannot buy the
 *    hero with traffic.
 * 3. Within a round we also avoid showing the same category or campus
 *    back-to-back when an alternative exists, so the hero looks varied.
 * 4. The pool is capped (default 24) for performance. Because round 1 is
 *    one-per-store ordered by the fairness score, a new seller's first
 *    product enters round 1 near the front — with 50 stores it is in the
 *    first cycle the moment it is listed, ahead of older listings from
 *    established stores. As its boost decays it settles into the normal
 *    round-robin like everyone else.
 */

export interface ShowcaseCandidate {
  id: string;
  storeId: string;
  category: string;
  campusId: string;
  createdAt: string;
  views?: number;
}

const DAY = 86_400_000;

export function fairnessScore(
  p: ShowcaseCandidate,
  storeCreatedAt: string | undefined,
  nowMs: number,
): number {
  const ageDays = Math.max(0, (nowMs - Date.parse(p.createdAt)) / DAY);
  let score = 0;
  // Recency boost for the listing itself — decays over a month.
  if (ageDays < 1) score += 100;
  else if (ageDays < 7) score += 60;
  else if (ageDays < 30) score += 25;
  // New-seller boost — a store opened recently gets a real chance.
  if (storeCreatedAt) {
    const storeAgeDays = Math.max(0, (nowMs - Date.parse(storeCreatedAt)) / DAY);
    if (storeAgeDays < 14) score += 40;
    else if (storeAgeDays < 30) score += 15;
  }
  // Popularity counts a little, hard-capped so it never dominates fairness.
  score += Math.min(10, Math.log10(1 + (p.views || 0)) * 4);
  return score;
}

/** Greedy reorder so the same category/campus is not back-to-back if avoidable. */
function diversify<T extends ShowcaseCandidate>(items: T[]): T[] {
  const out: T[] = [];
  const pool = [...items];
  while (pool.length) {
    const last = out[out.length - 1];
    let idx = 0;
    if (last) {
      const better = pool.findIndex((p) => p.category !== last.category && p.campusId !== last.campusId);
      const okCat = pool.findIndex((p) => p.category !== last.category);
      idx = better >= 0 ? better : okCat >= 0 ? okCat : 0;
    }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

/**
 * Build the hero rotation pool: round-robin across stores (max one product
 * per store per round), fairness-ordered inside each round, capped.
 */
export function selectShowcasePool<T extends ShowcaseCandidate>(
  products: T[],
  storeCreatedAt: Map<string, string> | Record<string, string>,
  opts: { cap?: number; nowMs?: number } = {},
): T[] {
  const cap = opts.cap ?? 24;
  const nowMs = opts.nowMs ?? Date.now();
  const storeAge = (id: string) =>
    storeCreatedAt instanceof Map ? storeCreatedAt.get(id) : storeCreatedAt[id];

  const byStore = new Map<string, T[]>();
  for (const p of products) {
    const list = byStore.get(p.storeId) || [];
    list.push(p);
    byStore.set(p.storeId, list);
  }
  // Each store's queue: its fairest (usually newest) products first.
  for (const list of byStore.values()) {
    list.sort((a, b) =>
      fairnessScore(b, storeAge(b.storeId), nowMs) - fairnessScore(a, storeAge(a.storeId), nowMs)
      || b.createdAt.localeCompare(a.createdAt));
  }

  const pool: T[] = [];
  for (let round = 0; pool.length < cap; round++) {
    const roundItems: T[] = [];
    for (const list of byStore.values()) {
      if (list[round]) roundItems.push(list[round]);
    }
    if (!roundItems.length) break;
    roundItems.sort((a, b) =>
      fairnessScore(b, storeAge(b.storeId), nowMs) - fairnessScore(a, storeAge(a.storeId), nowMs)
      || b.createdAt.localeCompare(a.createdAt));
    pool.push(...diversify(roundItems));
  }
  return pool.slice(0, cap);
}

/**
 * Fair ordering for homepage sections (e.g. Recently added): keep the
 * caller's order as the base, but cap how many slots one store can take
 * while other stores still have products waiting.
 */
export function fairSectionOrder<T extends ShowcaseCandidate>(
  products: T[],
  limit: number,
  maxPerStoreFirstPass = 2,
): T[] {
  const out: T[] = [];
  const counts = new Map<string, number>();
  const deferred: T[] = [];
  for (const p of products) {
    const n = counts.get(p.storeId) || 0;
    if (n < maxPerStoreFirstPass && out.length < limit) {
      out.push(p); counts.set(p.storeId, n + 1);
    } else deferred.push(p);
  }
  for (const p of deferred) {
    if (out.length >= limit) break;
    out.push(p);
  }
  return out;
}
