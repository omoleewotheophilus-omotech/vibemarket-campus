// Unit tests: fair hero showcase rotation at scale (200 products / 50 stores).
import { execSync } from "node:child_process";
import assert from "node:assert";
execSync("npx tsc src/lib/showcase.ts --outDir /tmp/showcase-test --module nodenext --target es2022 --moduleResolution nodenext",
  { stdio: "inherit" });
const { selectShowcasePool, fairSectionOrder, fairnessScore } = await import("/tmp/showcase-test/showcase.js");

const DAY = 86_400_000;
const now = Date.parse("2026-12-26T12:00:00.000Z");
const iso = (ms) => new Date(ms).toISOString();
const CATS = ["Fashion and Clothing", "Shoes and Footwear", "Food and Drinks", "Beauty and Skincare", "Phones and Electronics"];
const CAMPUSES = ["lasustech", "unilag", "lasu", "yabatech"];

// 50 established stores, 4 products each = 200, listed 40-90 days ago,
// one big store with huge views trying to dominate.
const storeCreated = {};
const products = [];
for (let s = 0; s < 50; s++) {
  storeCreated[`store${s}`] = iso(now - (60 + s) * DAY);
  for (let i = 0; i < 4; i++) {
    products.push({ id: `p${s}-${i}`, storeId: `store${s}`, category: CATS[(s + i) % CATS.length],
      campusId: CAMPUSES[s % CAMPUSES.length], createdAt: iso(now - (40 + s + i) * DAY),
      views: s === 0 ? 100000 : 10 });
  }
}
let pool = selectShowcasePool(products, storeCreated, { cap: 24, nowMs: now });
assert.equal(pool.length, 24, "pool capped at 24");
// Per-store cap: with 50 stores, first 24 must all be different stores (round 1).
assert.equal(new Set(pool.map((p) => p.storeId)).size, 24, "one product per store in first cycle");
assert.equal(pool.filter((p) => p.storeId === "store0").length, 1, "big-view store cannot dominate");

// A brand-new seller lists their first product right now.
storeCreated["newstore"] = iso(now - 3600_000);
const newProduct = { id: "new-1", storeId: "newstore", category: "Fashion and Clothing",
  campusId: "lasustech", createdAt: iso(now - 60_000), views: 0 };
pool = selectShowcasePool([...products, newProduct], storeCreated, { cap: 24, nowMs: now });
const newIdx = pool.findIndex((p) => p.id === "new-1");
assert.ok(newIdx >= 0 && newIdx < 4, `new seller product in first hero window (index ${newIdx})`);
assert.equal(new Set(pool.map((p) => p.storeId)).size, 24, "still one per store after new seller joins");

// Boost decays: same product 60 days later, store 60 days old -> no boost left.
const fresh = fairnessScore(newProduct, storeCreated["newstore"], now);
const stale = fairnessScore(newProduct, storeCreated["newstore"], now + 60 * DAY);
assert.ok(fresh >= 140 && stale < 5, `boost decays (${fresh} -> ${stale})`);

// Small catalogue (today: ~9 listings, 2 stores) — everything rotates.
const small = [];
for (let i = 0; i < 6; i++) small.push({ id: `a${i}`, storeId: "A", category: CATS[i % 5], campusId: "lasustech", createdAt: iso(now - i * DAY), views: 0 });
for (let i = 0; i < 3; i++) small.push({ id: `b${i}`, storeId: "B", category: CATS[i % 5], campusId: "unilag", createdAt: iso(now - i * DAY), views: 0 });
pool = selectShowcasePool(small, { A: iso(now - 30 * DAY), B: iso(now - 2 * DAY) }, { cap: 24, nowMs: now });
assert.equal(pool.length, 9, "all 9 listings in rotation");
assert.equal(pool[0].storeId, "B", "newer store leads round 1");
assert.notEqual(pool[0].storeId, pool[1].storeId, "stores alternate");

// fairSectionOrder: max 2 per store while others wait.
const section = fairSectionOrder(small, 8, 2);
assert.equal(section.length, 8);
assert.ok(section.slice(0, 4).filter((p) => p.storeId === "A").length <= 2, "section caps dominant store early");

console.log("showcase unit tests: all pass");
