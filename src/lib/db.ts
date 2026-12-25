import { promises as fs } from "fs";
import path from "path";
import { DB, seedDB } from "./types";

/**
 * Data layer: one JSON document holding table-like collections.
 * Production (Vercel): private Blob store via BLOB_READ_WRITE_TOKEN.
 * Local/dev/test: JSON file at DATA_FILE (default ./data.json).
 * All writes go through mutate() which serializes read-modify-write
 * within the process. See README for concurrency limits + Postgres path.
 */
const BLOB_PATH = "vibemarket-data.json";
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN && !process.env.DATA_FILE;
const dataFile = () => path.resolve(process.env.DATA_FILE || "./data.json");

let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

function ensureSeed(db: DB): DB {
  // Merge in any newly-seeded campuses and the Aira sub-admin account.
  for (const c of seedDB().campuses) if (!db.campuses.some((x) => x.id === c.id)) db.campuses.push(c);
  const aira = seedDB().users[0];
  if (!db.users.some((u) => u.email === aira.email)) db.users.push(aira);
  db.auditLog = db.auditLog || []; db.settings = db.settings || {};
  db.conversations = db.conversations || []; db.messages = db.messages || [];
  db.pushSubscriptions = db.pushSubscriptions || [];
  db.buyerReviews = db.buyerReviews || [];
  db.analyticsEvents = db.analyticsEvents || [];
  return db;
}
async function readRaw(): Promise<DB> {
  if (useBlob()) {
    const { get } = await import("@vercel/blob");
    const res = await get(BLOB_PATH, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return ensureSeed(seedDB());
    const text = await new Response(res.stream).text();
    if (!text.trim()) return ensureSeed(seedDB());
    return ensureSeed({ ...seedDB(), ...(JSON.parse(text) as DB) });
  }
  try {
    const text = await fs.readFile(dataFile(), "utf8");
    return ensureSeed({ ...seedDB(), ...(JSON.parse(text) as DB) });
  } catch {
    return ensureSeed(seedDB());
  }
}

async function writeRaw(db: DB): Promise<void> {
  const text = JSON.stringify(db);
  if (useBlob()) {
    const { put } = await import("@vercel/blob");
    await put(BLOB_PATH, text, {
      access: "private", addRandomSuffix: false, allowOverwrite: true,
      contentType: "application/json", cacheControlMaxAge: 0,
    });
    return;
  }
  const file = dataFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  await fs.writeFile(tmp, text, "utf8");
  await fs.rename(tmp, file);
}

export async function readDB(): Promise<DB> { return serialized(readRaw); }

/** Read-modify-write. Return value is passed through; throw to abort without writing. */
export async function mutate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return serialized(async () => {
    const db = await readRaw();
    const result = await fn(db);
    await writeRaw(db);
    return result;
  });
}
