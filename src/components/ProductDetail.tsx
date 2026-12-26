"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, btnGhost, btnPrimary, inputCls, labelCls } from "@/lib/client";
import { formatNaira } from "@/lib/types";
import { ProductCard, RatingSummary, ReliabilityLine, ReportButton, ResponseLine, ReviewKindBadge, Stars, VerifiedBadge, FoundingBadge, FeaturedBadge, productGrid } from "@/components/ui";
import { formatRelative, listedLabel } from "@/lib/time";
import ShareButton from "@/components/ShareButton";
import MessageSellerButton from "@/components/MessageSellerButton";

export default function ProductDetail({ id, initialName }: { id: string; initialName?: string }) {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [img, setImg] = useState(0);
  const [saved, setSaved] = useState(false);
  const [showOrder, setShowOrder] = useState(false);
  const [me, setMe] = useState<any>(null);
  const [form, setForm] = useState({ quantity: 1, buyerName: "", buyerPhone: "", fulfilment: "collection", address: "", message: "", paymentMethod: "pay_on_delivery" });
  const [placing, setPlacing] = useState(false);
  const idem = useRef(crypto.randomUUID());

  useEffect(() => {
    api(`/api/products/${id}`).then((d) => { setData(d); setSaved(d.savedByMe); }).catch((e) => setError(e.message));
    api(`/api/products/${id}/view`, { method: "POST", body: "{}" }).catch(() => {});
    api("/api/bootstrap").then((d) => { setMe(d.user); if (d.user) setForm((f) => ({ ...f, buyerName: d.user.name, buyerPhone: d.user.phone || "" })); }).catch(() => {});
  }, [id]);

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16 text-center"><h1 className="text-2xl font-bold">Product not found</h1><p className="text-gray-600 mt-2">{error}</p><Link href="/explore" className="mt-5 inline-flex rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Explore products</Link></div>;
  if (!data) return <div className="mx-auto max-w-site px-4 py-6 sm:py-8 lg:px-8">
    <h1 className="vm-wrap text-[22px] font-bold leading-tight sm:text-3xl">{initialName || "Product"}</h1>
    <p className="py-10 text-muted">Loading product…</p></div>;
  const p = data.product, store = data.store;

  async function toggleSave() {
    if (!me) return router.push(`/login?next=/product/${id}`);
    try { const d = await api(`/api/products/${id}/save`, { method: "POST", body: "{}" }); setSaved(d.saved); }
    catch (e: any) { alert(e.message); }
  }
  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (placing) return;
    setPlacing(true);
    try {
      const d = await api("/api/orders", { method: "POST", body: JSON.stringify({ ...form, productId: id, idempotencyKey: idem.current }) });
      router.push(`/orders/${d.order.id}`);
    } catch (err: any) { alert(err.message); setPlacing(false); }
  }

  return <div className="mx-auto max-w-site px-4 py-6 sm:py-8 lg:px-8">
    <div className="grid gap-6 md:grid-cols-2">
      <div className="min-w-0">
        <div className="aspect-[16/10] overflow-hidden rounded-lg border border-line bg-gray-100">
          {p.images?.[img] ? <img src={p.images[img]} alt={p.name} className="h-full w-full object-cover" />
            : <div className="flex h-full items-center justify-center text-6xl"><svg className="h-12 w-12 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="m21 15-4.5-4.5L9 18" /></svg></div>}
        </div>
        {p.images?.length > 1 && <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {p.images.map((src: string, i: number) => <button key={i} onClick={() => setImg(i)}
            className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === img ? "border-brand-600" : "border-transparent"}`}>
            <img src={src} alt="" className="h-full w-full object-cover" /></button>)}
        </div>}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-700">{p.category}{p.subcategory ? ` · ${p.subcategory}` : ""}</p>
        <h1 className="vm-wrap mt-1 text-[22px] font-bold leading-tight sm:text-3xl">{p.name}</h1>
        <p className="mt-3 text-[28px] font-bold text-ink">{formatNaira(p.price)}</p>
        <p className="mt-2 text-sm">
          {p.isAvailable ? <span className="font-semibold text-green-700">● Available</span> : <span className="font-semibold text-muted">● Currently unavailable</span>}
          {p.stock !== null && p.stock !== undefined && <span className="text-muted"> · {p.stock} in stock</span>}
          {p.condition && <span className="text-muted"> · Condition: {p.condition}</span>}
          {p.createdAt && <span className="text-muted"> · {listedLabel(p.createdAt)}</span>}
        </p>
        {store && <Link href={`/store/${store.slug}`} className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-white p-3.5 shadow-card">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-700">
            {store.logoUrl ? <img src={store.logoUrl} alt="" className="h-full w-full object-cover" /> : store.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0"><span className="flex min-w-0 items-center gap-1.5 font-bold"><span className="truncate">{store.name}</span>{store.verified && <VerifiedBadge />}{store.founding && <FoundingBadge />}{store.featured && <FeaturedBadge />}</span>
          {store.reviewCount > 0 && store.rating != null
            ? <span className="flex items-center gap-1 text-[13px]"><Stars rating={store.rating} /><strong>{Number(store.rating).toFixed(1)}</strong><span className="text-muted">({store.reviewCount} reviews)</span></span>
            : <span className="text-[13px] text-muted">New seller — no reviews yet</span>}
          <ReliabilityLine r={store.reliability} />
          <ResponseLine response={store.response} />
          <span className="text-[13px] text-muted">Visit storefront →</span></span>
        </Link>}
        {p.description && <p className="vm-wrap mt-4 whitespace-pre-line text-gray-700">{p.description}</p>}
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button disabled={!p.isAvailable} onClick={() => me ? setShowOrder(!showOrder) : router.push(`/login?next=/product/${id}`)} className={btnPrimary + " flex-1 sm:flex-none px-7 py-3 text-base"}>
            {p.isAvailable ? "Buy Now" : "Unavailable"}</button>
          <button onClick={toggleSave} className={btnGhost + " flex-1 sm:flex-none"}>{saved ? "Saved" : "Save"}</button>
          <MessageSellerButton productId={p.id} />
          <ShareButton title={p.name} text={`${p.name} — ${formatNaira(p.price)} on VibeMarket`} />
        </div>
        <div className="mt-3"><ReportButton targetType="product" targetId={p.id} /></div>

        {showOrder && <form onSubmit={placeOrder} className="mt-5 space-y-3.5 rounded-lg border border-brand-100 bg-white p-4 shadow-card sm:p-5">
          <h2 className="text-lg font-bold">Place your order</h2>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>Quantity</label>
              <input type="number" inputMode="numeric" min="1" max={p.stock ?? 1000} className={inputCls} value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} required /></div>
            <div><label className={labelCls}>Total</label>
              <p className="flex h-11 items-center rounded-md bg-brand-50 px-3.5 font-bold text-brand-700">{formatNaira(p.price * (form.quantity || 0))}</p></div>
          </div>
          <div><label className={labelCls}>Your name</label>
            <input className={inputCls} value={form.buyerName} onChange={(e) => setForm({ ...form, buyerName: e.target.value })} required /></div>
          <div><label className={labelCls}>Phone number</label>
            <input type="tel" inputMode="tel" autoComplete="tel" className={inputCls} value={form.buyerPhone} onChange={(e) => setForm({ ...form, buyerPhone: e.target.value })} required placeholder="0803 000 0000" /></div>
          <div><label className={labelCls}>Delivery or collection?</label>
            <select className={inputCls} value={form.fulfilment} onChange={(e) => setForm({ ...form, fulfilment: e.target.value })}>
              <option value="collection">Campus collection</option>
              <option value="delivery">Delivery</option>
            </select></div>
          <div><label className={labelCls}>{form.fulfilment === "delivery" ? "Delivery address" : "Collection details (where/when on campus)"}</label>
            <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><label className={labelCls}>Message to seller (optional)</label>
            <textarea className={inputCls + " h-auto py-2.5"} rows={2} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          <fieldset>
            <legend className={labelCls}>How will you pay?</legend>
            <div className="space-y-2">
              <label className={`flex cursor-pointer gap-3 rounded-lg border p-3.5 ${form.paymentMethod === "pay_on_delivery" ? "border-brand-600 bg-brand-50" : "border-line bg-white"}`}>
                <input type="radio" name="paymentMethod" className="mt-0.5 h-5 w-5 shrink-0 accent-purple-700"
                  checked={form.paymentMethod === "pay_on_delivery"}
                  onChange={() => setForm({ ...form, paymentMethod: "pay_on_delivery" })} />
                <span><span className="font-bold">Pay on delivery — inspect first</span>
                  <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">Recommended · safest</span>
                  <span className="block text-[13px] text-gray-600 mt-0.5">
                    Agree a public campus meetup, inspect the product, then pay the seller directly.
                    The seller may add a delivery fee when accepting. You get a handover code to complete the order.</span></span>
              </label>
              <label className={`flex cursor-pointer gap-3 rounded-lg border p-3.5 ${form.paymentMethod === "pay_before_delivery" ? "border-brand-600 bg-brand-50" : "border-line bg-white"}`}>
                <input type="radio" name="paymentMethod" className="mt-0.5 h-5 w-5 shrink-0 accent-purple-700"
                  checked={form.paymentMethod === "pay_before_delivery"}
                  onChange={() => setForm({ ...form, paymentMethod: "pay_before_delivery" })} />
                <span><span className="font-bold">Pay seller directly before delivery</span>
                  <span className="block text-[13px] text-gray-600 mt-0.5">
                    Transfer to the seller after they accept, then upload your payment screenshot for them to confirm.</span></span>
              </label>
            </div>
          </fieldset>
          {form.paymentMethod === "pay_before_delivery" && <p className="rounded-lg bg-red-50 px-4 py-3 text-[13px] text-red-800">
            <strong>Risk warning:</strong> VibeMarket does not hold your money and cannot refund you if a seller
            disappears after payment{store && !store.verified ? " — this seller is not verified" : ""}
            {store && store.reviewCount === 0 ? " and has no reviews yet" : ""}.
            Paying on delivery after inspecting is safer, especially with a new seller.
          </p>}
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
            VibeMarket records your order but does <strong>not</strong> process or guarantee payments — money never touches the platform.
            {form.paymentMethod === "pay_on_delivery"
              ? " Meet in a public place on campus and inspect before you pay."
              : " After the seller accepts, they will share payment instructions and you pay them directly."}
          </p>
          <button disabled={placing} className={btnPrimary + " w-full py-3"}>{placing ? "Placing order…" : "Place Order"}</button>
        </form>}
      </div>
    </div>

    {data.reviews?.length > 0 && <section className="mt-10">
      <h2 className="mb-2 text-xl font-bold">Reviews for this product</h2>
      <div className="mb-4"><RatingSummary rating={p.rating} total={p.reviewCount} verifiedCount={p.verifiedReviewCount} customerCount={p.customerReviewCount} /></div>
      <div className="grid gap-3 sm:grid-cols-2">{data.reviews.map((r: any) =>
        <div key={r.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} /><ReviewKindBadge kind={r.kind} /></div>
          {r.text && <p className="vm-wrap mt-1 text-gray-700">{r.text}</p>}
          <p className="mt-1 text-[12px] text-muted">{r.buyerName} · {formatRelative(r.createdAt)}</p>
        </div>)}</div>
    </section>}

    {data.related?.length > 0 && <section className="mt-10">
      <h2 className="mb-4 text-xl font-bold">Related products</h2>
      <div className={productGrid}>{data.related.map((r: any) => <ProductCard key={r.id} p={r} />)}</div>
    </section>}
  </div>;
}
