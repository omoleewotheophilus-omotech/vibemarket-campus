"use client";
import Link from "next/link";
import { useState } from "react";
import { formatNaira } from "@/lib/types";
import { listedLabel } from "@/lib/time";

export type ProductT = any; export type StoreT = any;

export function VerifiedBadge() {
  return <span title="Verified seller" className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-brand-700">
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.8 14.5 4l3.3-.3 1 3.1 2.9 1.6-1.3 3 1.3 3-2.9 1.6-1 3.1-3.3-.3L12 21.2 9.5 19l-3.3.3-1-3.1L2.3 14.6l1.3-3-1.3-3 2.9-1.6 1-3.1 3.3.3Z" /><path d="m9 12.2 2 2 4-4.4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
    Verified
  </span>;
}

/** One of the first 50 stores on VibeMarket (or admin-granted). */
export function FoundingBadge() {
  return <span title="Founding Seller — one of the first 50 stores on VibeMarket"
    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9Z" /></svg>
    Founding Seller
  </span>;
}
export function FeaturedBadge() {
  return <span className="inline-flex shrink-0 items-center rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">Featured</span>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="text-amber-500" aria-label={`${rating} out of 5 stars`}>
    {"★".repeat(Math.round(rating))}<span className="text-gray-300">{"★".repeat(5 - Math.round(rating))}</span></span>;
}
export function ReviewKindBadge({ kind }: { kind?: string }) {
  if (kind === "customer")
    return <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">Customer review</span>;
  if (kind === "buyer_review")
    return <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">Seller review of buyer</span>;
  return <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">✓ Verified order</span>;
}

/** Buyer rating from revealed seller reviews. Seller-facing / self-facing
 *  only — never rendered on public storefronts or product pages. */
export function BuyerRatingLine({ rating, className = "" }: { rating?: any; className?: string }) {
  if (!rating) return null;
  if (rating.isNewBuyer || rating.rating == null)
    return <span className={`text-[13px] text-muted ${className}`}>New buyer — no seller reviews yet</span>;
  return <span className={`inline-flex flex-wrap items-center gap-1.5 text-[13px] ${className}`}>
    <Stars rating={rating.rating} /><strong>{Number(rating.rating).toFixed(1)}</strong>
    <span className="text-muted">buyer rating ({rating.count} seller review{rating.count === 1 ? "" : "s"})</span>
  </span>;
}
export function RatingSummary({ rating, total, verifiedCount, customerCount, small = false }:
  { rating: number | null; total: number; verifiedCount?: number; customerCount?: number; small?: boolean }) {
  if (!total || rating == null) return <p className="text-sm text-muted">No reviews yet.</p>;
  return <div className={small ? "text-sm" : ""}>
    <p className="flex flex-wrap items-center gap-1.5">
      <Stars rating={rating} /><strong>{Number(rating).toFixed(1)}</strong>
      <span className="text-muted">({total} review{total === 1 ? "" : "s"}
        {verifiedCount !== undefined && customerCount !== undefined &&
          <> · {verifiedCount} verified order · {customerCount} customer</>})</span>
    </p>
    {!small && <p className="mt-0.5 text-[12px] text-muted">
      Overall rating weights verified-order reviews twice as much as customer reviews left via a seller's review link.</p>}
  </div>;
}
export function ReliabilityLine({ r, label = "Completed orders" }: { r?: any; label?: string }) {
  if (!r) return null;
  return <p className="text-[13px] text-muted">
    {label}: <strong className="text-ink">{r.completedOrders}</strong>
    {r.warning && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
      ⚠ Repeated no-shows reported</span>}
  </p>;
}

/** Bucketed seller response time + last-active (server-computed labels
 *  only). New sellers honestly show "New seller", never invented stats. */
export function ResponseLine({ response, className = "" }: { response?: any; className?: string }) {
  if (!response) return null;
  const main = response.label || (response.isNewSeller ? "New seller" : null);
  if (!main && !response.lastActiveLabel) return null;
  return <p className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted ${className}`}>
    <svg className="h-3.5 w-3.5 shrink-0 text-brand-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    {main && <span className="font-medium text-ink">{main}</span>}
    {main && response.lastActiveLabel && <span aria-hidden="true">·</span>}
    {response.lastActiveLabel && <span>{response.lastActiveLabel}</span>}
  </p>;
}

export function Avatar({ name, src, size = "h-6 w-6 text-[11px]" }: { name: string; src?: string; size?: string }) {
  return <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-700`}>
    {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : (name || "S").slice(0, 1).toUpperCase()}
  </span>;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="rounded-lg border border-line bg-[#fafafa] px-5 py-10 text-center sm:px-6 sm:py-12">
    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16l-1.2 12.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8L4 7Z" /><path d="M8.5 10V6a3.5 3.5 0 0 1 7 0v4" /></svg>
    </div>
    <h3 className="text-base font-bold text-ink">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{text}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>;
}

function SaveHeart({ productId }: { productId: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  return <button type="button" aria-label={saved ? "Remove from saved" : "Save product"} aria-pressed={saved} disabled={busy}
    className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-gray-100 ${saved ? "text-red-500" : "text-muted hover:text-ink"}`}
    onClick={async (e) => {
      e.preventDefault(); e.stopPropagation();
      setBusy(true);
      try {
        const { api } = await import("@/lib/client");
        const d = await api(`/api/me/saved/${productId}`, { method: "POST", body: "{}" });
        setSaved(!!d.saved);
      } catch (err: any) {
        if (/log in|unauthorized|401/i.test(err.message || "")) window.location.href = "/login?next=/explore";
      } finally { setBusy(false); }
    }}>
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 3.7-3.5 6.9-8.5 10.9Z" />
    </svg>
  </button>;
}

export function ProductCard({ p }: { p: ProductT }) {
  return <Link href={`/product/${p.id}`} className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white transition hover:shadow-pop">
    <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
      {p.images?.[0]
        ? <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
        : <div className="flex h-full items-center justify-center text-gray-300">
            <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="m21 15-4.5-4.5L9 18" /></svg>
          </div>}
      {!p.isAvailable && <span className="absolute left-2 top-2 rounded bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-muted shadow-card">Unavailable</span>}
    </div>
    <div className="flex min-w-0 flex-1 flex-col px-3 pb-2.5 pt-3 sm:px-3.5 sm:pb-3">
      <div className="flex items-center gap-2">
        <Avatar name={p.storeName || "Store"} src={p.storeLogoUrl} />
        <span className="truncate text-sm font-semibold text-ink">{p.storeName}</span>
        {p.storeVerified && <VerifiedBadge />}
        {p.storeFounding && <FoundingBadge />}
      </div>
      <h3 className="mt-2 line-clamp-2 min-h-[42px] text-[15px] leading-snug text-ink transition group-hover:text-brand-700">{p.name}</h3>
      {(p.storeReviewCount > 0 && p.storeRating != null) || (p.reviewCount > 0 && p.rating != null)
        ? <p className="mt-1 flex items-center gap-1 text-sm">
            <svg className="h-4 w-4 text-amber-500" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9Z" /></svg>
            <span className="font-bold text-ink">{Number(p.storeRating ?? p.rating).toFixed(1)}</span>
            <span className="text-muted">({p.storeReviewCount || p.reviewCount})</span>
            {p.storeReliability?.warning && <span className="text-amber-600" title="Repeated no-shows reported">⚠</span>}
          </p>
        : <p className="mt-1 truncate text-[13px] text-muted">{p.category}{p.createdAt ? ` · ${listedLabel(p.createdAt)}` : ""}</p>}
      <div className="mt-auto flex items-center justify-between border-t border-line pt-2.5 [margin-top:auto]">
        <span className="-ml-2"><SaveHeart productId={p.id} /></span>
        <p className="whitespace-nowrap text-[13px] text-muted sm:text-sm">From <span className="text-[15px] font-bold text-ink sm:text-base">{formatNaira(p.price)}</span></p>
      </div>
    </div>
  </Link>;
}

export function StoreCard({ s }: { s: StoreT }) {
  return <Link href={`/store/${s.slug}`} className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white transition hover:shadow-pop">
    <div className="h-24 overflow-hidden bg-brand-50">
      {s.coverUrl && <img src={s.coverUrl} alt={`${s.name} cover`}  className="h-full w-full object-cover" loading="lazy" />}
    </div>
    <div className="flex flex-1 flex-col px-4 pb-4">
      <div className="-mt-6 mb-2.5"><Avatar name={s.name} src={s.logoUrl} size="h-12 w-12 text-lg ring-2 ring-white" /></div>
      <h3 className="flex items-center gap-1.5 font-bold text-ink transition group-hover:text-brand-700">
        <span className="truncate">{s.name}</span>{s.verified && <VerifiedBadge />}{s.founding && <FoundingBadge />}{s.featured && <FeaturedBadge />}
      </h3>
      <p className="mt-1 line-clamp-2 min-h-[40px] text-sm text-muted">{s.description || s.category}</p>
      {s.reviewCount > 0 && s.rating != null && <p className="mt-1.5 flex items-center gap-1 text-sm">
        <Stars rating={s.rating} /><strong>{Number(s.rating).toFixed(1)}</strong>
        <span className="text-muted">({s.reviewCount})</span>
        {s.reliability?.warning && <span className="text-amber-600" title="Repeated no-shows reported">⚠</span>}</p>}
      <ResponseLine response={s.response} className="mt-2" />
      <p className="mt-auto border-t border-line pt-3 text-[13px] text-muted [margin-top:auto]">
        {s.category} · {s.productCount ?? 0} product{(s.productCount ?? 0) === 1 ? "" : "s"} available
        {s.reliability?.completedOrders > 0 && <> · {s.reliability.completedOrders} completed order{s.reliability.completedOrders === 1 ? "" : "s"}</>}
      </p>
    </div>
  </Link>;
}

export function Section({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return <section className="mx-auto max-w-site px-4 py-7 sm:py-8 lg:px-8">
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="min-w-0 text-xl font-bold leading-tight text-ink sm:text-[22px]">{title}</h2>
      {href && <Link href={href} className="-my-2 inline-flex min-h-[44px] shrink-0 items-center px-1 text-sm font-semibold text-brand-700 hover:underline">See all</Link>}
    </div>
    {children}
  </section>;
}
export const productGrid = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-4";

export function StatusPill({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending_acceptance: "bg-amber-50 text-amber-800 ring-amber-200",
    accepted: "bg-blue-50 text-blue-800 ring-blue-200",
    rejected: "bg-red-50 text-red-800 ring-red-200",
    awaiting_payment: "bg-amber-50 text-amber-800 ring-amber-200",
    payment_confirmed: "bg-teal-50 text-teal-800 ring-teal-200",
    ready_for_collection: "bg-teal-50 text-teal-800 ring-teal-200",
    dispatched: "bg-indigo-50 text-indigo-800 ring-indigo-200",
    completed: "bg-green-50 text-green-800 ring-green-200",
    cancelled: "bg-gray-100 text-gray-700 ring-gray-200",
    disputed: "bg-red-50 text-red-800 ring-red-200",
    payment_proof_submitted: "bg-amber-50 text-amber-800 ring-amber-200",
    meetup_confirmed: "bg-purple-50 text-purple-800 ring-purple-200",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold capitalize ring-1 ring-inset ${colors[status] || "bg-gray-100 text-gray-700 ring-gray-200"}`}>{status.replaceAll("_", " ")}</span>;
}

export function ReportButton({ targetType, targetId }: { targetType: string; targetId: string }) {
  return <button className="-mx-2 inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-muted underline-offset-2 transition hover:text-red-600 hover:underline"
    onClick={async () => {
      const reason = window.prompt("Why are you reporting this? (e.g. suspected scam, fake listing, misleading description)");
      if (!reason) return;
      const { api } = await import("@/lib/client");
      try { await api("/api/reports", { method: "POST", body: JSON.stringify({ targetType, targetId, reason }) });
        alert("Thanks — your report was recorded for moderation review.");
      } catch (e: any) { alert(e.message); }
    }}>Report</button>;
}
