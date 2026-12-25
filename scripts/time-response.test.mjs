// Unit tests: Lagos time display + seller response time.
// Compiles the TS helpers with the project's TypeScript, then asserts.
import { execSync } from "node:child_process";
import assert from "node:assert";
execSync("npx tsc src/lib/time.ts src/lib/trust.ts src/lib/types.ts --outDir /tmp/time-response-test --module nodenext --target es2022 --moduleResolution nodenext",
  { stdio: "inherit" });
const time = await import("/tmp/time-response-test/time.js");
const trust = await import("/tmp/time-response-test/trust.js");

// --- time display (Africa/Lagos = UTC+1, no DST) ---
// 2026-12-25T15:30:00Z = 4:30 PM Lagos.
const now = Date.parse("2026-12-25T15:30:00.000Z");
assert.equal(time.formatFull("2026-12-25T15:30:00.000Z"), "25 Dec 2026, 4:30 PM");
assert.equal(time.formatRelative(new Date(now - 30_000).toISOString(), now), "Just now");
assert.equal(time.formatRelative(new Date(now - 5 * 60_000).toISOString(), now), "5 min ago");
assert.equal(time.formatRelative(new Date(now - 2 * 3_600_000).toISOString(), now), "2h ago");
// Yesterday 4:30 PM Lagos = 2026-12-24T15:30Z
assert.equal(time.formatRelative("2026-12-24T15:30:00.000Z", now), "Yesterday 4:30 PM");
assert.equal(time.formatRelative("2026-12-22T15:30:00.000Z", now), "3 days ago");
assert.equal(time.formatRelative("2026-01-12T15:30:00.000Z", now), "12 Jan, 4:30 PM");
assert.equal(time.formatRelative("2025-01-12T15:30:00.000Z", now), "12 Jan 2025, 4:30 PM");
// Lagos day boundary: 23:30Z = 12:30 AM next day Lagos -> "today" listing
assert.equal(time.listedLabel("2026-12-24T23:30:00.000Z", now), "Listed today");
assert.equal(time.listedLabel("2026-12-22T15:30:00.000Z", now), "Listed 3 days ago");
assert.equal(time.formatMessageTime("2026-12-25T15:30:00.000Z", now), "4:30 PM");
assert.equal(time.formatMessageTime("2026-12-24T15:30:00.000Z", now), "Yesterday 4:30 PM");
assert.equal(time.formatRelative("not-a-date", now), "");

// --- median + buckets ---
assert.equal(trust.median([]), null);
assert.equal(trust.median([10]), 10);
assert.equal(trust.median([30, 10, 20]), 20);
assert.equal(trust.median([10, 20, 30, 40]), 25);
assert.equal(trust.responseBucket(10), "Usually responds within a few minutes");
assert.equal(trust.responseBucket(45), "Usually responds within ~1 hour");
assert.equal(trust.responseBucket(180), "Usually responds within a few hours");
assert.equal(trust.responseBucket(1000), "Usually responds within a day");
assert.equal(trust.responseBucket(2000), "Usually responds within 1–2 days");
assert.equal(trust.responseBucket(5000), "Usually responds within a few days");
assert.equal(trust.lastActiveBucket(new Date(now - 5 * 60_000).toISOString(), now), "Active now");
assert.equal(trust.lastActiveBucket(new Date(now - 30 * 60_000).toISOString(), now), "Active in the last hour");
assert.equal(trust.lastActiveBucket(new Date(now - 5 * 3_600_000).toISOString(), now), "Active today");
assert.equal(trust.lastActiveBucket(new Date(now - 30 * 3_600_000).toISOString(), now), "Active yesterday");
assert.equal(trust.lastActiveBucket(new Date(now - 4 * 86_400_000).toISOString(), now), "Active this week");
assert.equal(trust.lastActiveBucket(undefined, now), null);

// --- sellerResponse from real timestamps ---
const iso = (ms) => new Date(ms).toISOString();
function dbWith(convs, orders = []) {
  return {
    users: [{ id: "seller1", lastActiveAt: iso(now - 10 * 60_000) }],
    conversations: convs.map((c, i) => ({ id: `c${i}`, buyerId: "buyer1", sellerId: "seller1", storeId: "s1" })),
    messages: convs.flatMap((c, i) => [
      { id: `m${i}a`, conversationId: `c${i}`, senderId: "buyer1", createdAt: iso(c.start) },
      ...(c.replyMins != null
        ? [{ id: `m${i}b`, conversationId: `c${i}`, senderId: "seller1", createdAt: iso(c.start + c.replyMins * 60_000) }]
        : []),
    ]),
    orders,
  };
}
// 3 replies: 20, 40, 90 min -> median 40 -> ~1 hour
let r = trust.sellerResponse(dbWith([
  { start: now - 2 * 86_400_000, replyMins: 20 },
  { start: now - 3 * 86_400_000, replyMins: 40 },
  { start: now - 4 * 86_400_000, replyMins: 90 },
]), "seller1", now);
assert.equal(r.sampleSize, 3);
assert.equal(r.medianMinutes, 40);
assert.equal(r.label, "Usually responds within ~1 hour");
assert.equal(r.lastActiveLabel, "Active now");
// Below minimum sample (2) -> no public label
r = trust.sellerResponse(dbWith([
  { start: now - 2 * 86_400_000, replyMins: 5 },
  { start: now - 3 * 86_400_000, replyMins: 5 },
]), "seller1", now);
assert.equal(r.sampleSize, 2);
assert.equal(r.label, null);
// Unanswered + older than 30 days do not count
r = trust.sellerResponse(dbWith([
  { start: now - 2 * 86_400_000, replyMins: null },
  { start: now - 40 * 86_400_000, replyMins: 5 },
  { start: now - 41 * 86_400_000, replyMins: 5 },
  { start: now - 42 * 86_400_000, replyMins: 5 },
]), "seller1", now);
assert.equal(r.sampleSize, 0);
assert.equal(r.label, null);
// Order acceptance counts as a sample
const order = { id: "o1", sellerId: "seller1", buyerId: "buyer1",
  createdAt: iso(now - 86_400_000),
  statusHistory: [{ status: "pending_acceptance", at: iso(now - 86_400_000), by: "buyer1" },
    { status: "accepted", at: iso(now - 86_400_000 + 30 * 60_000), by: "seller1" }] };
r = trust.sellerResponse(dbWith([
  { start: now - 2 * 86_400_000, replyMins: 10 },
  { start: now - 3 * 86_400_000, replyMins: 50 },
], [order]), "seller1", now);
assert.equal(r.sampleSize, 3);
assert.equal(r.medianMinutes, 30);

// --- public shape: labels only, no exact times/sample counts ---
const pub = trust.publicSellerResponse(dbWith([
  { start: now - 2 * 86_400_000, replyMins: 20 },
  { start: now - 3 * 86_400_000, replyMins: 40 },
  { start: now - 4 * 86_400_000, replyMins: 90 },
]), { ownerId: "seller1", createdAt: iso(now - 90 * 86_400_000) }, now);
assert.deepEqual(Object.keys(pub).sort(), ["isNewSeller", "label", "lastActiveLabel"]);
assert.equal(pub.isNewSeller, false);
const pubNew = trust.publicSellerResponse(dbWith([]),
  { ownerId: "seller1", createdAt: iso(now - 2 * 86_400_000) }, now);
assert.equal(pubNew.label, null);
assert.equal(pubNew.isNewSeller, true);
assert.ok(!JSON.stringify(pub).includes("T"), "no ISO timestamps in public response");

console.log("time-response: all assertions passed");
