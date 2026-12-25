import crypto from "crypto";
import { cookies } from "next/headers";
import { readDB } from "./db";
import type { User } from "./types";

const COOKIE = "vm_session";
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET env var is required in production");
  return "dev-only-secret-change-me";
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [, salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(candidate, Buffer.from(hash, "hex"));
}
export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newId = () => crypto.randomUUID();

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}
export async function createSession(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
  });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

export async function sessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data.uid || data.exp < Date.now()) return null;
    return data.uid as string;
  } catch { return null; }
}

export async function currentUser(): Promise<User | null> {
  const uid = await sessionUserId();
  if (!uid) return null;
  const db = await readDB();
  return db.users.find((u) => u.id === uid) || null;
}

/** Grandfathering: accounts created before email verification have
 *  emailVerified === undefined and count as verified. */
export const isEmailVerified = (u: User) => u.emailVerified !== false;

export const publicUser = (u: User) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || "",
  avatarUrl: u.avatarUrl || "", campusId: u.campusId, createdAt: u.createdAt, adminRole: u.adminRole || null,
  emailVerified: isEmailVerified(u),
  sellerDigest: u.notificationPrefs?.sellerDigest !== false,
});
