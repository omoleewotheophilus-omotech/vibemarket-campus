"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRelative } from "@/lib/time";
import { api, btnPrimary, inputCls, labelCls } from "@/lib/client";
import { RatingSummary, ReliabilityLine, ReviewKindBadge, Stars, VerifiedBadge } from "@/components/ui";

export default function ReviewStoreClient({ slug, storeName }: { slug: string; storeName?: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = () => api(`/api/review-store/${slug}`).then((d) => {
    setData(d);
    if (d.myReview) { setRating(d.myReview.rating); setText(d.myReview.text || ""); }
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16 text-center">
    <h1 className="text-2xl font-bold">Store not found</h1>
    <p className="text-gray-600 mt-2">This review link is not valid. Ask the seller for a fresh link.</p></div>;
  if (!data) return <div className="mx-auto max-w-2xl px-4 py-7 text-center">
    <h1 className="text-2xl font-bold">Review {storeName || "this store"}</h1>
    <p className="py-8 text-muted">Loading…</p></div>;
  const store = data.store, me = data.me;
  const next = encodeURIComponent(`/review/${slug}`);

  return <div className="mx-auto max-w-2xl px-4 py-7 space-y-5">
    <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-2xl font-bold text-brand-700">
        {store.logoUrl ? <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
          : store.name.slice(0, 1).toUpperCase()}
      </span>
      <h1 className="mt-3 flex items-center justify-center gap-2 text-2xl font-bold">
        Review {store.name}{store.verified && <VerifiedBadge />}</h1>
      <p className="mt-1 text-sm text-muted">{store.category} · {store.campusId.toUpperCase()}</p>
      <div className="mt-3 flex justify-center">
        <RatingSummary rating={store.rating} total={store.reviewCount}
          verifiedCount={store.verifiedReviewCount} customerCount={store.customerReviewCount} />
      </div>
      <div className="mt-1 flex justify-center"><ReliabilityLine r={store.reliability} /></div>
      <Link href={`/store/${store.slug}`} className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-700 hover:underline">
        Visit storefront →</Link>
    </div>

    <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6">
      <h2 className="text-lg font-bold">{data.myReview ? "Your customer review" : "Leave a customer review"}</h2>
      <p className="mt-1 text-sm text-gray-600">
        Bought from {store.name} before? Your review helps other students trust this seller.
        It is labelled <strong>“Customer review”</strong> — reviews from completed VibeMarket orders
        are labelled “Verified order” and count twice as much in the overall rating.</p>

      {!me && <div className="mt-4 space-y-3">
        <p className="text-sm font-medium">Sign up or log in to leave your review — this keeps reviews honest.</p>
        <div className="flex flex-wrap gap-2.5">
          <Link href={`/register?next=${next}`} className={btnPrimary}>Create free account</Link>
          <Link href={`/login?next=${next}`} className="rounded-md border border-brand-200 px-5 py-2.5 font-semibold text-brand-700">Log in</Link>
        </div>
      </div>}
      {me?.isOwner && <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
        This is your own store, so you cannot review it. Share this link with your past customers instead.</p>}
      {me && !me.isOwner && data.emailVerificationRequired && !me.emailVerified && <div className="mt-4">
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Verify your email first, then come back to this link to leave your review.</p>
        <Link href="/verify-email" className={btnPrimary + " mt-3 inline-flex"}>Verify my email</Link>
      </div>}
      {me && !me.isOwner && (!data.emailVerificationRequired || me.emailVerified) && (
        done ? <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 font-medium text-green-800">
          ✓ Thank you! Your customer review for {store.name} is live.</p>
        : <form className="mt-4 space-y-3" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true);
            try {
              await api(`/api/review-store/${slug}`, { method: "POST", body: JSON.stringify({ rating, text }) });
              setDone(true); await load();
            } catch (err: any) { alert(err.message); }
            setBusy(false);
          }}>
            <div>
              <label className={labelCls}>Your rating</label>
              <div className="text-4xl">{[1, 2, 3, 4, 5].map((n) =>
                <button type="button" key={n} aria-label={`${n} stars`} onClick={() => setRating(n)}
                  className={`min-h-[44px] min-w-[44px] ${n <= rating ? "text-amber-500" : "text-gray-300"}`}>★</button>)}</div>
            </div>
            <div>
              <label className={labelCls}>Your review</label>
              <textarea className={inputCls + " h-auto py-2.5"} rows={3} value={text} onChange={(e) => setText(e.target.value)}
                placeholder="What did you buy? How was the quality, price and the seller?" />
            </div>
            <button disabled={busy} className={btnPrimary + " w-full py-3"}>
              {busy ? "Submitting…" : data.myReview ? "Update my review" : "Submit review"}</button>
            {data.myReview && <p className="text-[13px] text-muted">One customer review per person per store — submitting updates yours.</p>}
          </form>
      )}
    </div>

    {data.reviews?.length > 0 && <section>
      <h2 className="mb-3 text-lg font-bold">Reviews for {store.name}</h2>
      <div className="space-y-3">{data.reviews.map((r: any) =>
        <div key={r.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} /><ReviewKindBadge kind={r.kind} /></div>
          {r.text && <p className="mt-1 text-gray-700">{r.text}</p>}
          <p className="mt-1 text-[12px] text-muted">{r.buyerName} · {formatRelative(r.createdAt)}</p>
        </div>)}</div>
    </section>}
  </div>;
}
