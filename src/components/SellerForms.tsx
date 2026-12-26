"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, compressImage, inputCls, labelCls } from "@/lib/client";
import { CATEGORIES, formatNaira } from "@/lib/types";
import { EmptyState, RatingSummary, ReliabilityLine, StatusPill } from "@/components/ui";
import { PushSettingsCard } from "@/components/PushNotifications";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import { ShareLinkButton } from "@/components/ShareLinkSheet";
import { FoundingBadge, FeaturedBadge } from "@/components/ui";
import { formatRelative, listedLabel } from "@/lib/time";

export function SellerNav() {
  const links = [["Overview", "/sell"], ["My Store", "/sell/store"], ["My Products", "/sell/products"],
    ["Add Product", "/sell/products/new"], ["Orders", "/orders?as=seller"], ["Messages", "/messages"],
    ["Verification", "/sell/verification"]];
  return <nav className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Seller sections">
    {links.map(([t, href]) => <Link key={href} href={href}
      className="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-brand-200 bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">{t}</Link>)}
  </nav>;
}

export function SellerDashboard() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const markShared = () => { api("/api/me/onboarding", { method: "POST", body: JSON.stringify({ action: "shared" }) }).catch(() => {}); };
  useEffect(() => {
    api("/api/bootstrap").then(async (d) => {
      if (!d.user) return router.push("/login?next=/sell");
      if (d.user.role !== "seller") return router.push("/profile#sell");
      setMe(d.user);
      setData(await api("/api/seller/dashboard"));
      setOrders((await api("/api/orders?as=seller")).orders.slice(0, 5));
    }).catch(() => router.push("/login"));
  }, [router]);
  if (!data) return <p className="py-16 text-center text-muted">Loading your dashboard…</p>;
  const s = data.stats;
  const cards = [["Total products", s.totalProducts], ["Available products", s.availableProducts],
    ["Total orders", s.totalOrders], ["Pending orders", s.pendingOrders],
    ["Completed orders", s.completedOrders], ["Product views", s.productViews]];
  return <div className="mx-auto max-w-5xl px-4 py-7">
    <h1 className="text-2xl sm:text-3xl font-bold">Seller Dashboard</h1>
    <p className="text-gray-600 mt-1">{data.store ? <>Your store: <Link href={`/store/${data.store.slug}`} className="font-semibold text-brand-700 hover:underline">{data.store.name}</Link></>
      : "You have not created your storefront yet."}</p>
    <div className="mt-5"><SellerNav /></div>
    {me?.adminRole && <Link href="/admin"
      className="mb-5 flex min-h-[44px] items-center justify-between rounded-lg bg-brand-600 px-5 py-3 font-bold text-white shadow-card transition hover:bg-brand-700">
      <span>Admin panel — analytics, users, reports</span><span aria-hidden="true">→</span></Link>}
    {data.store && <div className="mb-6 rounded-lg border border-brand-200 bg-brand-50/60 p-4 shadow-card sm:p-5">
      <h2 className="text-lg font-bold">Share your store &amp; get reviews</h2>
      <p className="mt-1 text-sm text-gray-600">Tap a button and your link appears at the top, ready to copy — no scrolling.</p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <ShareLinkButton primary label="Share store" title="Your store link"
          url={data.storeLink} text={`Check out ${data.store.name} on VibeMarket:`} onShared={markShared} />
        <ShareLinkButton label="Get review link" title="Your review link"
          url={data.reviewLink} onShared={markShared}
          text={`Hello! Thank you for buying from ${data.store.name}. Please leave me a review on VibeMarket:`}
          note="Past customers sign up and verify their email, then leave a customer review." />
        <Link href="/sell/products/new" className={btnGhost + " min-h-[44px] flex-1 sm:flex-none"}>+ Add product</Link>
      </div>
    </div>}
    {data.onboarding && <div className="mb-6"><OnboardingChecklist initial={data.onboarding} /></div>}
    {data.store && data.founding?.isFounding && <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 shadow-card sm:p-5">
      <p className="flex flex-wrap items-center gap-2"><FoundingBadge />{data.founding.featured && <FeaturedBadge />}
        <strong className="text-amber-900">You are a Founding Seller{data.founding.rank ? ` (#${data.founding.rank} of the first ${data.founding.limit} stores)` : ""}.</strong></p>
      <p className="mt-1.5 text-sm leading-relaxed text-amber-900">
        Your Founding Seller badge shows on your storefront and listings. Founding sellers will be
        featured free in January when students resume — keep your store active and stocked to make the most of it.
        {data.founding.spotsRemaining > 0 && <> Only {data.founding.spotsRemaining} founding spot{data.founding.spotsRemaining === 1 ? "" : "s"} left — invite other campus sellers.</>}</p>
    </div>}
    {!data.store && <EmptyState title="Create your storefront first" text="Give your store a name, logo and description — then publish products immediately, no approval wait."
      action={<Link href="/sell/store" className={btnPrimary}>Create my store</Link>} />}
    <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {cards.map(([t, v]) => <div key={t as string} className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
        <p className="text-3xl font-bold text-brand-700">{v}</p><p className="text-sm text-muted mt-1">{t}</p></div>)}
    </div>
    {data.store && <div className="mt-6 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
      <h2 className="text-lg font-bold">Your response time</h2>
      {data.response?.label
        ? <p className="mt-1 text-sm text-gray-600">Buyers see: <strong className="text-ink">{data.response.label}</strong>
            {data.response.lastActiveLabel && <> · {data.response.lastActiveLabel}</>}.
            Based on your last {data.response.sampleSize} first replies and order acceptances in the past 30 days
            {data.response.medianMinutes != null && <> (typical response: about {data.response.medianMinutes < 60
              ? `${Math.max(1, data.response.medianMinutes)} minutes`
              : `${Math.round(data.response.medianMinutes / 6) / 10} hours`})</>}.</p>
        : <p className="mt-1 text-sm text-gray-600">Buyers currently see <strong className="text-ink">New seller</strong> on your store.
            Once you have replied to at least 3 buyers or accepted 3 orders, your typical response time will show here and on your storefront.</p>}
      <p className="mt-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900">
        Tip: turn on notifications below and reply to new messages and orders quickly — fast responses win more sales on campus.</p>
    </div>}
    {data.store && <div className="mt-6 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
      <h2 className="text-lg font-bold">Request reviews from past customers</h2>
      <p className="mt-1 text-sm text-gray-600">
        Share this link with people who bought from you before (for example on WhatsApp).
        They sign up, verify their email, and leave a <strong>customer review</strong> for {data.store.name}.
        Reviews from completed VibeMarket orders are labelled “Verified order” and count twice as much in your overall rating.</p>
      <div className="mt-3"><RatingSummary rating={data.reviewSummary?.rating} total={data.reviewSummary?.total || 0}
        verifiedCount={data.reviewSummary?.verifiedCount} customerCount={data.reviewSummary?.customerCount} /></div>
      <div className="mt-1"><ReliabilityLine r={data.reliability} label="Your completed orders" /></div>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <ShareLinkButton primary label="Get review link" title="Your review link"
          url={data.reviewLink} onShared={markShared}
          text={`Hello! Thank you for buying from ${data.store.name}. Please leave me a review on VibeMarket:`}
          note="Past customers sign up and verify their email, then leave a customer review." />
        <ShareLinkButton label="Share store" title="Your store link"
          url={data.storeLink} text={`Check out ${data.store.name} on VibeMarket:`} onShared={markShared} />
      </div>
    </div>}
    <div className="mt-6" id="notifications"><PushSettingsCard seller /></div>
    <h2 className="mt-8 mb-3 text-lg font-bold">Latest orders</h2>
    {orders.length === 0 ? <p className="text-muted text-sm">No orders yet. Share your storefront link to get discovered.</p>
      : <div className="space-y-2.5">{orders.map((o) => <Link key={o.id} href={`/orders/${o.id}`}
          className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-4 shadow-card">
          <span className="min-w-0"><span className="vm-wrap font-bold">{o.productName}</span>
            <span className="block text-[13px] text-muted">{o.reference} · {o.buyerName} · {formatNaira(o.total)} · {formatRelative(o.createdAt)}</span></span>
          <StatusPill status={o.status} /></Link>)}</div>}
  </div>;
}

export function StoreForm() {
  const router = useRouter();
  const [existing, setExisting] = useState<any>(undefined);
  const [campuses, setCampuses] = useState<any[]>([]);
  const [step, setStep] = useState(1); // new-store wizard: 1 basics, 2 optional details
  const [form, setForm] = useState({ name: "", description: "", category: "Other", campusId: "lasustech",
    logoUrl: "", coverUrl: "", publicPhone: "", publicWhatsapp: "", publicEmail: "", isAvailable: true });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/api/bootstrap").then(async (d) => {
      setCampuses(d.campuses);
      if (!d.user) return router.push("/login?next=/sell/store");
      if (d.user.role !== "seller") return router.push("/profile#sell");
      setForm((f) => ({ ...f, campusId: d.user.campusId }));
      const { store } = await api("/api/me/store");
      setExisting(store);
      if (store) setForm({ ...store, logoUrl: store.logoUrl || "", coverUrl: store.coverUrl || "",
        publicPhone: store.publicPhone || "", publicWhatsapp: store.publicWhatsapp || "", publicEmail: store.publicEmail || "" });
    }).catch(() => router.push("/login"));
  }, [router]);
  if (existing === undefined) return <p className="py-16 text-center text-muted">Loading…</p>;
  const imgField = (key: "logoUrl" | "coverUrl", label: string, dim: number) =>
    <div><label className={labelCls}>{label} (optional)</label>
      {form[key] && <img src={form[key]} alt="" className="mb-2 h-20 w-full rounded-lg object-cover" />}
      <input type="file" accept="image/*" className="block w-full max-w-full py-2 text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-[#c5c6c9] file:bg-white file:px-4 file:font-semibold" onChange={async (e) => {
        const f = e.target.files?.[0]; if (f) setForm({ ...form, [key]: await compressImage(f, dim, 0.85) }); }} /></div>;

  async function save() {
    setBusy(true); setError("");
    try {
      if (existing) { await api("/api/me/store", { method: "PATCH", body: JSON.stringify(form) }); router.push("/sell"); }
      else {
        await api("/api/stores", { method: "POST", body: JSON.stringify(form) });
        // Straight to listing the first product — the whole point of opening a store.
        router.push("/sell/products/new?welcome=1");
      }
    } catch (err: any) { setError(err.message); setBusy(false); }
  }
  const basics = <>
    <div><label className={labelCls}>Store name *</label>
      <input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tunde's Sneaker Plug" />
      <p className="mt-1 text-[13px] text-muted">This is the only thing you must fill in. Everything else can be skipped and added later.</p></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><label className={labelCls}>Main category</label>
        <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      <div><label className={labelCls}>Campus</label>
        <select className={inputCls} value={form.campusId} disabled={!!existing} onChange={(e) => setForm({ ...form, campusId: e.target.value })}>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.city}</option>)}</select>
        {existing && <p className="mt-1 text-[13px] text-muted">Campus is fixed once your store is created.</p>}</div>
    </div>
  </>;
  const optionalDetails = <>
    <div><label className={labelCls}>Description (optional)</label>
      <textarea className={inputCls + " h-auto py-2.5"} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What do you sell? Where on campus can buyers find you?" /></div>
    <div className="grid gap-4 sm:grid-cols-2">
      {imgField("logoUrl", "Store logo", 500)}
      {imgField("coverUrl", "Cover picture", 1200)}
      <div><label className={labelCls}>Public phone (optional)</label><input className={inputCls} value={form.publicPhone} onChange={(e) => setForm({ ...form, publicPhone: e.target.value })} /></div>
      <div><label className={labelCls}>Public email (optional)</label><input className={inputCls} value={form.publicEmail} onChange={(e) => setForm({ ...form, publicEmail: e.target.value })} /></div>
    </div>
    <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
      <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-brand-600" />
      Store is open / available
    </label>
    <p className="text-[13px] text-muted">Buyers contact you through in-app messages on VibeMarket. Only share contact details publicly if you want to.</p>
  </>;

  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">{existing ? "Store Settings" : "Open Your Store"}</h1>
    {existing
      ? <p className="text-gray-600 mt-1">Public link: <Link href={`/store/${existing.slug}`} className="vm-wrap inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">/store/{existing.slug}</Link>
          {existing.verified ? " · ✓ Verified" : " · Not verified (verification is optional)"}</p>
      : <p className="mt-1 text-gray-600">Step {step} of 2 — {step === 1 ? "name your store" : "add details, or skip them"}. Your store goes live immediately, no approval wait.</p>}
    <div className="mt-5"><SellerNav /></div>
    <form className="space-y-4 rounded-lg border border-line bg-white p-4 shadow-card sm:p-6"
      onSubmit={(e) => { e.preventDefault();
        if (!existing && step === 1) { if (form.name.trim()) setStep(2); return; }
        save(); }}>
      {!existing && step === 2 && <div className="flex items-center justify-between gap-3 rounded-lg bg-brand-50 px-4 py-2">
        <p className="text-sm font-medium text-brand-900">All of this is optional.</p>
        <button type="button" disabled={busy} onClick={save}
          className="inline-flex min-h-[44px] shrink-0 items-center px-2 font-bold text-brand-700 hover:underline">
          Skip for now →</button>
      </div>}
      {existing ? <>{basics}{optionalDetails}</> : step === 1 ? basics : optionalDetails}
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      {existing
        ? <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Saving…" : "Save store settings"}</button>
        : step === 1
          ? <div className="space-y-2.5">
              <button disabled={!form.name.trim()} className={btnPrimary + " w-full py-3 disabled:opacity-50"}>Continue</button>
              <button type="button" disabled={busy || !form.name.trim()} onClick={save}
                className={btnGhost + " w-full py-3 disabled:opacity-50"}>
                {busy ? "Opening your store…" : "Skip details — open my store now"}</button>
            </div>
          : <div className="space-y-2.5">
              <button disabled={busy} className={btnPrimary + " w-full py-3"}>
                {busy ? "Opening your store…" : "Open my store and list a product"}</button>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => setStep(1)} className={btnGhost + " flex-1 py-3"}>Back</button>
                <button type="button" disabled={busy} onClick={save} className={btnGhost + " flex-1 py-3"}>
                  Skip for now</button>
              </div>
              <p className="text-center text-[13px] text-muted">You can add a logo, cover picture and description any time in Store Settings.</p>
            </div>}
    </form>
  </div>;
}

export function SellerProducts() {
  const [products, setProducts] = useState<any[] | null>(null);
  const load = () => api("/api/seller/products").then((d) => setProducts(d.products)).catch(() => setProducts([]));
  useEffect(() => { load(); }, []);
  return <div className="mx-auto max-w-4xl px-4 py-7">
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">My Products</h1>
      <Link href="/sell/products/new" className={btnPrimary}>+ Add product</Link>
    </div>
    <div className="mt-5"><SellerNav /></div>
    {products === null ? <p className="py-10 text-center text-muted">Loading…</p>
    : products.length === 0 ? <EmptyState title="No products yet" text="Publish your first product — it appears in the marketplace and your storefront immediately."
        action={<Link href="/sell/products/new" className={btnPrimary}>Add a product</Link>} />
    : <div className="space-y-3">{products.map((p) =>
        <div key={p.id} className="flex gap-3.5 rounded-lg border border-line bg-white p-3.5 shadow-card">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-2xl sm:h-20 sm:w-20">
            {p.images?.[0] ? <img src={p.images[0]} alt="" className="h-full w-full object-cover" /> : <span className="text-gray-300">—</span>}</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold truncate">{p.name}</p>
            <p className="text-brand-700 font-bold">{formatNaira(p.price)}
              <span className="ml-2 text-[13px] font-medium text-muted">{p.isAvailable ? "Available" : "Unavailable"}
              {p.stock !== null && p.stock !== undefined ? ` · ${p.stock} in stock` : ""} · {p.views} views</span><span className="ml-2 text-[13px] font-medium text-muted">· {listedLabel(p.createdAt)}</span></p>
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              <Link href={`/product/${p.id}`} className="-ml-2 inline-flex min-h-[44px] items-center px-2 font-semibold text-brand-700 hover:underline">View</Link>
              <Link href={`/sell/products/${p.id}/edit`} className="inline-flex min-h-[44px] items-center px-2 font-semibold text-brand-700 hover:underline">Edit</Link>
              <button className="inline-flex min-h-[44px] items-center px-2 font-semibold text-red-600 hover:underline" onClick={async () => {
                if (confirm(`Delete "${p.name}"?`)) { await api(`/api/products/${p.id}`, { method: "DELETE" }); load(); } }}>Delete</button>
            </div>
          </div>
        </div>)}</div>}
  </div>;
}

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", description: "", price: "", category: CATEGORIES[0] as string,
    subcategory: "", images: [] as string[], stock: "", condition: "", isAvailable: true });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [loaded, setLoaded] = useState(!productId);
  const [published, setPublished] = useState<any>(null); // { product, store }
  const [welcome, setWelcome] = useState(false);
  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).get("welcome") === "1");
    if (!productId) return;
    api(`/api/products/${productId}`).then(({ product: p }) => {
      setForm({ name: p.name, description: p.description || "", price: String(p.price), category: p.category,
        subcategory: p.subcategory || "", images: p.images || [], stock: p.stock ?? "", condition: p.condition || "",
        isAvailable: p.isAvailable });
      setLoaded(true);
    }).catch((e) => setError(e.message));
  }, [productId]);
  if (!loaded) return <p className="py-16 text-center text-muted">Loading…</p>;

  if (published) return <div className="mx-auto max-w-2xl px-4 py-7">
    <div className="rounded-lg border border-green-200 bg-green-50 p-5 shadow-card sm:p-6">
      <h1 className="text-2xl font-bold text-green-900">🎉 Your product is live</h1>
      <p className="mt-1.5 text-[15px] text-green-800">
        <strong>{published.product.name}</strong> — {formatNaira(published.product.price)} is now in the marketplace
        and on your storefront. Share your store link so buyers find it today.</p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {published.store && <ShareLinkButton primary label="Share store" title="Your store link"
          url={`https://vibemarket.com.ng/store/${published.store.slug}`}
          text={`Check out ${published.store.name} on VibeMarket:`} />}
        {published.store && <ShareLinkButton label="Get review link" title="Your review link"
          url={`https://vibemarket.com.ng/review/${published.store.slug}`}
          text={`Hello! Thank you for buying from ${published.store.name}. Please leave me a review on VibeMarket:`}
          note="Past customers sign up and verify their email, then leave a customer review." />}
      </div>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button className={btnGhost + " min-h-[44px] flex-1 sm:flex-none"}
          onClick={() => { setPublished(null); setForm({ name: "", description: "", price: "", category: form.category,
            subcategory: "", images: [], stock: "", condition: "", isAvailable: true }); }}>
          + Add another product</button>
        <Link href={`/product/${published.product.id}`} className={btnGhost + " min-h-[44px] flex-1 sm:flex-none"}>View product</Link>
        <Link href="/sell" className={btnGhost + " min-h-[44px] flex-1 sm:flex-none"}>Go to dashboard</Link>
      </div>
    </div>
  </div>;

  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">{productId ? "Edit Product" : "Add a Product"}</h1>
    <p className="text-gray-600 mt-1">{welcome
      ? <><strong>Your store is open.</strong> Now list your first product — only a name, price and category are needed. Photos and description can be added later.</>
      : <>Only a name, price and category are needed. Listings publish <strong>immediately</strong> — no approval wait.</>}</p>
    <div className="mt-5"><SellerNav /></div>
    <form className="space-y-4 rounded-lg border border-line bg-white p-4 shadow-card sm:p-6"
      onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
        const payload = { ...form, price: Number(form.price), stock: form.stock === "" ? null : Number(form.stock) };
        try {
          if (productId) { await api(`/api/products/${productId}`, { method: "PATCH", body: JSON.stringify(payload) }); router.push("/sell/products"); }
          else {
            const { product } = await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
            const { store } = await api("/api/me/store").catch(() => ({ store: null }));
            setPublished({ product, store }); setBusy(false);
            window.scrollTo({ top: 0 });
          }
        } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div><label className={labelCls}>Product / service name *</label>
        <input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Nike Air Force 1 — Size 42" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Price (₦) *</label>
          <input className={inputCls} type="number" inputMode="decimal" min="1" step="any" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="15000" /></div>
        <div><label className={labelCls}>Category *</label>
          <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      </div>
      <div><label className={labelCls}>Product photos (optional — add now or later, up to 6)</label>
        <div className="flex flex-wrap gap-2">
          {form.images.map((src, i) => <span key={i} className="relative">
            <img src={src} alt="" className="h-20 w-20 rounded-lg object-cover" />
            <button type="button" aria-label="Remove image" className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-sm font-bold text-white shadow"
              onClick={() => setForm({ ...form, images: form.images.filter((_, j) => j !== i) })}>×</button></span>)}
          {form.images.length < 6 && <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-brand-200 text-brand-700">
            <span className="text-2xl">+</span><span className="text-[11px] font-semibold">Add photo</span>
            <input type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
              const files = Array.from(e.target.files || []).slice(0, 6 - form.images.length);
              const imgs = await Promise.all(files.map((f) => compressImage(f, 1000, 0.82)));
              setForm((f) => ({ ...f, images: [...f.images, ...imgs] })); e.target.value = ""; }} /></label>}
        </div>
        <p className="mt-1.5 text-[13px] text-muted">No photo yet? Publish now and add photos later from My Products — listings with photos do sell faster.</p></div>
      <div><label className={labelCls}>Description (optional)</label>
        <textarea className={inputCls + " h-auto py-2.5"} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Stock / quantity (optional)</label>
          <input className={inputCls} type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
        <div><label className={labelCls}>Subcategory (optional)</label>
          <input className={inputCls} value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} placeholder="e.g. Sneakers" /></div>
        <div><label className={labelCls}>Condition (optional)</label>
          <select className={inputCls} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
            <option value="">Not applicable</option><option>New</option><option>Used — like new</option>
            <option>Used — good</option><option>Used — fair</option></select></div>
        <label className="flex min-h-[44px] items-end gap-2 pb-2.5 text-sm font-medium">
          <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-brand-600" />
          Available for orders</label>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Publishing…" : productId ? "Save changes" : "Publish product now"}</button>
    </form>
  </div>;
}

export function Verification() {
  const [subs, setSubs] = useState<any[]>([]);
  const [form, setForm] = useState({ documentType: "Student ID", note: "", documentDataUrl: "" });
  const [msg, setMsg] = useState("");
  const load = () => api("/api/verification").then((d) => setSubs(d.submissions)).catch(() => {});
  useEffect(() => { load(); }, []);
  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">Seller Verification <span className="text-base font-semibold text-muted">(optional)</span></h1>
    <div className="mt-5"><SellerNav /></div>
    <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6 space-y-4">
      <p className="text-gray-700">Verification is <strong>completely optional</strong>. You can create a store, publish listings and receive orders without it.
        If you choose to verify, submit your student ID (or other identity evidence) below. It is kept private, never shown on your storefront,
        and only used to review whether your store earns a <strong>Verified</strong> badge. Submitting does not guarantee approval.</p>
      {subs.length > 0 && <div className="space-y-2">{subs.map((s) =>
        <p key={s.id} className="rounded-lg bg-brand-50 px-4 py-3 text-sm">
          {s.documentType} submitted {formatRelative(s.createdAt)} — status: <strong>{s.status}</strong></p>)}</div>}
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault();
        try { await api("/api/verification", { method: "POST", body: JSON.stringify(form) });
          setMsg("Submitted for review. Your store keeps working normally in the meantime."); load(); }
        catch (err: any) { alert(err.message); } }}>
        <div><label className={labelCls}>Document type</label>
          <select className={inputCls} value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
            <option>Student ID</option><option>Admission letter</option><option>Other identity evidence</option></select></div>
        <div><label className={labelCls}>Document photo</label>
          {form.documentDataUrl && <img src={form.documentDataUrl} alt="" className="mb-2 max-h-40 rounded-lg" />}
          <input type="file" accept="image/*" className="block w-full max-w-full py-2 text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-[#c5c6c9] file:bg-white file:px-4 file:font-semibold" onChange={async (e) => {
            const f = e.target.files?.[0]; if (f) setForm({ ...form, documentDataUrl: await compressImage(f, 1000, 0.85) }); }} /></div>
        <div><label className={labelCls}>Note (optional)</label>
          <textarea className={inputCls + " h-auto py-2.5"} rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
        {msg && <p className="text-sm font-medium text-green-700">{msg}</p>}
        <button className={btnPrimary}>Submit for verification review</button>
      </form>
    </div>
  </div>;
}
