/** Consistent, clear timestamps across VibeMarket, always in Africa/Lagos
 *  time regardless of the viewer's device timezone. Recent activity is
 *  relative ("5 min ago", "2h ago", "Yesterday 4:30 PM"); older items show
 *  a full date. Never render raw ISO strings to users. */
export const LAGOS_TZ = "Africa/Lagos";

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: LAGOS_TZ, year: "numeric", month: "numeric", day: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: LAGOS_TZ, hour: "numeric", minute: "2-digit", hour12: true,
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: LAGOS_TZ, day: "numeric", month: "short", year: "numeric",
});
const dateNoYearFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: LAGOS_TZ, day: "numeric", month: "short",
});

/** Lagos calendar day as a comparable number (days since epoch, Lagos). */
function lagosDayNumber(ms: number): number {
  const parts = partsFmt.formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
  return Math.floor(Date.UTC(get("year"), get("month") - 1, get("day")) / 86_400_000);
}
function lagosYear(ms: number): number {
  return Number(partsFmt.formatToParts(new Date(ms)).find((p) => p.type === "year")?.value || 0);
}

const parse = (iso: string | number | Date) =>
  iso instanceof Date ? iso.getTime() : typeof iso === "number" ? iso : Date.parse(iso);

/** "25 Dec 2026, 4:30 PM" (Lagos). For exact moments: meetup time, admin. */
export function formatFull(iso: string | number | Date): string {
  const ms = parse(iso);
  if (!Number.isFinite(ms)) return "";
  return `${dateFmt.format(new Date(ms))}, ${timeFmt.format(new Date(ms))}`;
}

/** Relative for recent, full date for older:
 *  Just now · 5 min ago · 2h ago · Today 4:30 PM · Yesterday 4:30 PM ·
 *  3 days ago · 12 Jan, 4:30 PM · 12 Jan 2025, 4:30 PM */
export function formatRelative(iso: string | number | Date, nowMs: number = Date.now()): string {
  const ms = parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diff = nowMs - ms;
  if (diff < 60_000) return "Just now"; // includes slight future clock skew
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins} min ago`;
  const dayDiff = lagosDayNumber(nowMs) - lagosDayNumber(ms);
  const time = timeFmt.format(new Date(ms));
  if (dayDiff === 0) {
    const hours = Math.floor(diff / 3_600_000);
    return hours < 12 ? `${hours}h ago` : `Today ${time}`;
  }
  if (dayDiff === 1) return `Yesterday ${time}`;
  if (dayDiff >= 2 && dayDiff <= 6) return `${dayDiff} days ago`;
  const date = lagosYear(ms) === lagosYear(nowMs)
    ? dateNoYearFmt.format(new Date(ms)) : dateFmt.format(new Date(ms));
  return `${date}, ${time}`;
}

/** Day-level relative for listings/reviews: Listed today / yesterday /
 *  3 days ago / 12 Jan 2026. */
export function formatRelativeDay(iso: string | number | Date, nowMs: number = Date.now()): string {
  const ms = parse(iso);
  if (!Number.isFinite(ms)) return "";
  const dayDiff = lagosDayNumber(nowMs) - lagosDayNumber(ms);
  if (dayDiff <= 0) return "today";
  if (dayDiff === 1) return "yesterday";
  if (dayDiff <= 30) return `${dayDiff} days ago`;
  return dateFmt.format(new Date(ms));
}
export const listedLabel = (iso: string, nowMs?: number) =>
  `Listed ${formatRelativeDay(iso, nowMs)}`;

/** Chat bubble time: "4:30 PM" today, "Yesterday 4:30 PM", else full date. */
export function formatMessageTime(iso: string | number | Date, nowMs: number = Date.now()): string {
  const ms = parse(iso);
  if (!Number.isFinite(ms)) return "";
  const dayDiff = lagosDayNumber(nowMs) - lagosDayNumber(ms);
  const time = timeFmt.format(new Date(ms));
  if (dayDiff <= 0) return time;
  if (dayDiff === 1) return `Yesterday ${time}`;
  if (dayDiff <= 6) return `${dayDiff} days ago, ${time}`;
  return formatFull(ms);
}
