import { promises as fs } from "fs";
import { mutate, readDB } from "./db";

/**
 * Web Push (VAPID) sender.
 * Configured when NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY exist.
 * The private key is only ever read from env — never logged or returned.
 * Local/test: PUSH_OUTBOX_FILE captures payloads as JSON lines instead of
 * sending (same pattern as MAIL_OUTBOX_FILE), so E2E can assert dispatch.
 */
export interface PushPayload { title: string; body: string; url?: string; tag?: string }

export const vapidPublicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
export const pushConfigured = () =>
  !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) ||
  !!process.env.PUSH_OUTBOX_FILE;

async function sendOne(sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: PushPayload, userId: string): Promise<"ok" | "gone" | "error"> {
  if (process.env.PUSH_OUTBOX_FILE) {
    await fs.appendFile(process.env.PUSH_OUTBOX_FILE,
      JSON.stringify({ userId, endpoint: sub.endpoint, payload }) + "\n", "utf8");
    return "ok";
  }
  try {
    const webpush = (await import("web-push")).default;
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:officialvibemarket@gmail.com",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!);
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: sub.keys },
      JSON.stringify({ title: payload.title, body: payload.body,
        url: payload.url || "/", tag: payload.tag || "vibemarket" }),
      { TTL: 60 * 60 * 24, urgency: "high" });
    return "ok";
  } catch (e: any) {
    const status = e?.statusCode;
    if (status === 404 || status === 410) return "gone"; // subscription expired/unsubscribed
    // Log category only — never endpoints, keys or payloads.
    console.error("push send failed", { statusCode: status || null, code: e?.code || null });
    return "error";
  }
}

/** Send to every device of a user; prune dead subscriptions. Never throws. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const db = await readDB();
    const subs = (db.pushSubscriptions || []).filter((s) => s.userId === userId);
    if (!subs.length) return;
    const gone: string[] = [];
    await Promise.all(subs.map(async (s) => {
      if ((await sendOne(s, payload, userId)) === "gone") gone.push(s.endpoint);
    }));
    if (gone.length) await mutate((d) => {
      d.pushSubscriptions = (d.pushSubscriptions || []).filter((s) => !gone.includes(s.endpoint));
    });
  } catch (e: any) {
    console.error("push dispatch failed", { code: e?.code || null });
  }
}

/* Fire-and-forget queue: notify() enqueues during a request; the API
 * handler flushes via Next's after() so push never blocks the response. */
const queue: { userId: string; payload: PushPayload }[] = [];
export function queuePush(userId: string, payload: PushPayload) {
  if (pushConfigured()) queue.push({ userId, payload });
}
export async function flushPushQueue(): Promise<void> {
  const jobs = queue.splice(0, queue.length);
  await Promise.all(jobs.map((j) => sendPushToUser(j.userId, j.payload)));
}
