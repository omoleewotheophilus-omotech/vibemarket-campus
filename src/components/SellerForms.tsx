"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, compressImage, inputCls, labelCls } from "@/lib/client";
import { CATEGORIES, formatNaira } from "@/lib/types";
import { EmptyState, RatingSummary, ReliabilityLine, StatusPill } from "@/components/ui";
import { PushSettingsCard } from "@/components/PushNotifications";
import OnboardingChecklist from "@/components/OnboardingChecklist";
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
  const [copied, setCopied] = useState(false);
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
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <code className="min-w-0 flex-1 truncate rounded-md bg-gray-50 px-3.5 py-2.5 text-sm text-brand-700">{data.reviewLink}</code>
        <button className={btnGhost} onClick={async () => {
          try { await navigator.clipboard.writeText(data.reviewLink); setCopied(true); markShared();
            setTimeout(() => setCopied(false), 2000); } catch { prompt("Copy your review link:", data.reviewLink); } }}>
          {copied ? "✓ Copied" : "Copy link"}</button>
        <a className={btnPrimary} target="_blank" rel="noopener noreferrer" onClick={markShared}
          href={`https://wa.me/?text=${encodeURIComponent(`Hello! Thank you for buying from ${data.store.name}. Please leave me a review on VibeMarket: ${data.reviewLink}`)}`}>
          Share on WhatsApp</a>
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
    <div><label className={labelCls}>{label}</label>
      {form[key] && <img src={form[key]} alt="" className="mb-2 h-20 w-full rounded-lg object-cover" />}
      <input type="file" accept="image/*" className="block w-full max-w-full py-2 text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-[#c5c6c9] file:bg-white file:px-4 file:font-semibold" onChange={async (e) => {
        const f = e.target.files?.[0]; if (f) setForm({ ...form, [key]: await compressImage(f, dim, 0.85) }); }} /></div>;
  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">{existing ? "Store Settings" : "Create Your Storefront"}</h1>
    {existing && <p className="text-gray-600 mt-1">Public link: <Link href={`/store/${existing.slug}`} className="vm-wrap inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">/store/{existing.slug}</Link>
      {existing.verified ? " · ✓ Verified" : " · Not verified (verification is optional)"}</p>}
    <div className="mt-5"><SellerNav /></div>
    <form className="space-y-4 rounded-lg border border-line bg-white p-4 shadow-card sm:p-6"
      onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
        try {
          if (existing) await api("/api/me/store", { method: "PATCH", body: JSON.stringify(form) });
          else await api("/api/stores", { method: "POST", body: JSON.stringify(form) });
          router.push("/sell");
        } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div><label className={labelCls}>Store name *</label><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tunde's Sneaker Plug" /></div>
      <div><label className={labelCls}>Description</label><textarea className={inputCls + " h-auto py-2.5"} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What do you sell? Where on campus can buyers find you?" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Main category</label>
          <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className={labelCls}>Campus</label>
          <select className={inputCls} value={form.campusId} disabled={!!existing} onChange={(e) => setForm({ ...form, campusId: e.target.value })}>
            {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.city}</option>)}</select></div>
        {imgField("logoUrl", "Store logo", 500)}
        {imgField("coverUrl", "Cover image", 1200)}
        <div><label className={labelCls}>Public phone (optional)</label><input className={inputCls} value={form.publicPhone} onChange={(e) => setForm({ ...form, publicPhone: e.target.value })} /></div>
        <div><label className={labelCls}>Public email (optional)</label><input className={inputCls} value={form.publicEmail} onChange={(e) => setForm({ ...form, publicEmail: e.target.value })} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-brand-600" />
        Store is open / available
      </label>
      <p className="text-[13px] text-muted">Buyers contact you through in-app messages on VibeMarket. Only share contact details publicly if you want to.</p>
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Saving…" : existing ? "Save store settings" : "Create storefront"}</button>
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
  useEffect(() => {
    if (!productId) return;
    api(`/api/products/${productId}`).then(({ product: p }) => {
      setForm({ name: p.name, description: p.description || "", price: String(p.price), category: p.category,
        subcategory: p.subcategory || "", images: p.images || [], stock: p.stock ?? "", condition: p.condition || "",
        isAvailable: p.isAvailable });
      setLoaded(true);
    }).catch((e) => setError(e.message));
  }, [productId]);
  if (!loaded) return <p className="py-16 text-center text-muted">Loading…</p>;
  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">{productId ? "Edit Product" : "Add a Product"}</h1>
    <p className="text-gray-600 mt-1">Listings publish <strong>immediately</strong> — no approval wait.</p>
    <div className="mt-5"><SellerNav /></div>
    <form className="space-y-4 rounded-lg border border-line bg-white p-4 shadow-card sm:p-6"
      onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
        const payload = { ...form, price: Number(form.price), stock: form.stock === "" ? null : Number(form.stock) };
        try {
          if (productId) await api(`/api/products/${productId}`, { method: "PATCH", body: JSON.stringify(payload) });
          else await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
          router.push("/sell/products");
        } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div><label className={labelCls}>Product photos (up to 6)</label>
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
        </div></div>
      <div><label className={labelCls}>Product / service name *</label>
        <input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Nike Air Force 1 — Size 42" /></div>
      <div><label className={labelCls}>Description</label>
        <textarea className={inputCls + " h-auto py-2.5"} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Price (₦) *</label>
          <input className={inputCls} type="number" inputMode="decimal" min="1" step="any" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="15000" /></div>
        <div><label className={labelCls}>Stock / quantity (optional)</label>
          <input className={inputCls} type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
        <div><label className={labelCls}>Category *</label>
          <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className={labelCls}>Subcategory (optional)</label>
          <input className={inputCls} value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} placeholder="e.g. Sneakers" /></div>
        <div><label className={labelCls}>Condition (optional)</label>
          <select className={inputCls} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
            <option value="">Not applicable</option><option>New</option><option>Used — like new</option>
            <option>Used — good</option><option>Used — fair</option></select></div>
        <label className="flex items-end gap-2 pb-2.5 text-sm font-medium">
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
