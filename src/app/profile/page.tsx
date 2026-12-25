"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, compressImage, inputCls, labelCls } from "@/lib/client";
import { BuyerRatingLine, EmptyState, ProductCard, Stars, productGrid } from "@/components/ui";
import { formatRelative } from "@/lib/time";
import { InstallAppButton } from "@/components/Chrome";
import { PushSettingsCard } from "@/components/PushNotifications";
import OnboardingChecklist from "@/components/OnboardingChecklist";

export default function Profile() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [campuses, setCampuses] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [buyerReviews, setBuyerReviews] = useState<any>(null);
  const [onboarding, setOnboarding] = useState<any>(null);
  const [digestOn, setDigestOn] = useState(true);
  const [form, setForm] = useState({ name: "", phone: "", campusId: "lasustech", avatarUrl: "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [msg, setMsg] = useState(""); const [error, setError] = useState("");

  useEffect(() => {
    api("/api/bootstrap").then((d) => {
      setCampuses(d.campuses);
      if (!d.user) { router.push("/login?next=/profile"); return; }
      setMe(d); setForm({ name: d.user.name, phone: d.user.phone || "", campusId: d.user.campusId, avatarUrl: d.user.avatarUrl || "" });
      setDigestOn(d.user.sellerDigest !== false);
      if (d.user.role === "seller")
        api("/api/seller/dashboard").then((sd) => setOnboarding(sd.onboarding)).catch(() => {});
    }).catch(() => router.push("/login"));
    api("/api/me/recently-viewed").then((d) => setRecent(d.products)).catch(() => {});
    api("/api/me/buyer-reviews").then(setBuyerReviews).catch(() => {});
  }, [router]);
  if (!me) return <p className="py-16 text-center text-muted">Loading your account…</p>;
  const user = me.user;

  return <div className="mx-auto max-w-4xl px-4 py-7 space-y-6">
    <div className="flex items-center gap-4">
      <span className="flex h-14 w-14 shrink-0 items-center sm:h-16 sm:w-16 justify-center overflow-hidden rounded-full bg-brand-100 text-2xl font-bold text-brand-700">
        {form.avatarUrl ? <img src={form.avatarUrl} alt="" className="h-full w-full object-cover" /> : user.name.slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0"><h1 className="vm-wrap text-[22px] font-bold sm:text-2xl">{user.name}</h1>
        <p className="vm-wrap text-muted text-sm">{user.email} · {user.role === "seller" ? "Seller account" : "Buyer account"}
          {user.adminRole && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
            {user.adminRole === "full_admin" ? "Full admin" : "Sub admin"}</span>}</p></div>
    </div>

    <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center text-sm font-semibold">
      {[["My Orders", "/orders"], ["Saved items", "/saved"], ["Messages", "/messages"], ["Notifications", "/notifications"],
        ...(user.role === "seller" ? [["Seller dashboard", "/sell"]] : []),
        ...(user.adminRole ? [["Admin panel", "/admin"]] : [])].map(([t, href]) =>
        <Link key={href} href={href} className="rounded-lg border border-line bg-white px-3 py-4 shadow-card hover:text-brand-700">{t}</Link>)}
    </nav>

    {user.role === "seller" && onboarding && <OnboardingChecklist initial={onboarding} />}

    {user.role !== "seller" && <div id="sell" className="rounded-lg border border-line bg-[#f7f5fb] p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div><h2 className="text-lg font-bold text-ink">Sell on VibeMarket</h2>
        <p className="mt-1 text-sm text-[#62646a]">Activate seller mode on this same account, open a storefront, and publish listings immediately — no approval wait, verification optional.</p></div>
      <button className="mt-4 min-h-[44px] shrink-0 rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700 sm:mt-0"
        onClick={async () => { await api("/api/me/become-seller", { method: "POST", body: "{}" }); router.push("/sell/store"); }}>
        Become a seller</button>
    </div>}

    <form className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6 space-y-4"
      onSubmit={async (e) => { e.preventDefault(); setMsg(""); setError("");
        try { await api("/api/me", { method: "PATCH", body: JSON.stringify(form) }); setMsg("Profile saved."); }
        catch (err: any) { setError(err.message); } }}>
      <h2 className="text-lg font-bold">My Profile</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Full name</label><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className={labelCls}>Phone</label><input type="tel" inputMode="tel" autoComplete="tel" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><label className={labelCls}>Your campus</label>
          <select className={inputCls} value={form.campusId} onChange={(e) => setForm({ ...form, campusId: e.target.value })}>
            {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.city}</option>)}
          </select></div>
        <div><label className={labelCls}>Profile picture</label>
          <input type="file" accept="image/*" className="block w-full max-w-full py-2 text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-[#c5c6c9] file:bg-white file:px-4 file:font-semibold" onChange={async (e) => {
            const f = e.target.files?.[0]; if (f) setForm({ ...form, avatarUrl: await compressImage(f, 400, 0.85) }); }} /></div>
      </div>
      {msg && <p className="text-sm font-medium text-green-700">{msg}</p>}
      {error && <p className="text-sm font-medium text-red-700">{error}</p>}
      <button className={btnPrimary}>Save profile</button>
    </form>

    <form className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6 space-y-4"
      onSubmit={async (e) => { e.preventDefault();
        try { await api("/api/me/password", { method: "POST", body: JSON.stringify(pw) }); alert("Password updated."); setPw({ current: "", next: "" }); }
        catch (err: any) { alert(err.message); } }}>
      <h2 className="text-lg font-bold">Account Settings</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={labelCls}>Current password</label><input type="password" className={inputCls} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required /></div>
        <div><label className={labelCls}>New password</label><input type="password" className={inputCls} minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></div>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className={btnGhost}>Change password</button>
        <button type="button" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={async () => { await api("/api/auth/logout", { method: "POST", body: "{}" }); router.push("/"); router.refresh(); }}>Log out</button>
      </div>
    </form>

    <section className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6">
      <h2 className="text-lg font-bold">Reviews about you</h2>
      <p className="mt-1 text-sm text-muted">Sellers rate buyers after completed orders. Reviews stay hidden until both sides submit or 7 days pass, and only sellers you order from can see your buyer rating — it is never public.</p>
      {buyerReviews ? <>
        <p className="mt-3"><BuyerRatingLine rating={buyerReviews.buyerRating} /></p>
        {buyerReviews.reliability && <p className="mt-1 text-[13px] text-muted">
          Completed orders: <strong className="text-ink">{buyerReviews.reliability.completedOrders}</strong>
          {buyerReviews.reliability.noShows > 0 && <> · <span className="font-medium text-amber-800">{buyerReviews.reliability.noShows} no-show{buyerReviews.reliability.noShows === 1 ? "" : "s"} reported</span></>}
        </p>}
        {buyerReviews.reviews?.length > 0
          ? <div className="mt-4 space-y-3">{buyerReviews.reviews.map((r: any) =>
              <div key={r.id} className="rounded-lg border border-line p-3.5">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Stars rating={r.rating} /><strong>{r.rating}/5</strong>
                  <span className="text-muted">from {r.storeName || r.sellerName}</span></p>
                {r.tags?.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{r.tags.map((t: string) =>
                  <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700">{t}</span>)}</p>}
                {r.text && <p className="vm-wrap mt-1.5 text-gray-700">“{r.text}”</p>}
                <p className="mt-1 text-[12px] text-muted">{formatRelative(r.createdAt)}</p>
              </div>)}</div>
          : <p className="mt-3 text-sm text-muted">No seller reviews yet. Complete an order and show up on time — good buyer reviews help sellers trust you faster.</p>}
      </> : <p className="mt-3 text-sm text-muted">Loading your buyer reviews…</p>}
    </section>

    {user.role === "seller" && <section className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6">
      <h2 className="text-lg font-bold">Weekly seller summary</h2>
      <p className="mt-1 text-sm text-muted">Once a week we send your real numbers — product views, store visits,
        messages, orders and new reviews — plus one tip to sell more. In-app, push and email.</p>
      <button type="button" aria-pressed={digestOn}
        className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-[#c5c6c9] bg-white px-5 py-2.5 font-semibold text-ink transition hover:border-ink"
        onClick={async () => { const next = !digestOn; setDigestOn(next);
          try { await api("/api/me", { method: "PATCH", body: JSON.stringify({ sellerDigest: next }) }); }
          catch { setDigestOn(!next); } }}>
        {digestOn ? "Weekly summary: On — tap to turn off" : "Weekly summary: Off — tap to turn on"}</button>
    </section>}

    <PushSettingsCard seller={user.role === "seller"} />

    <section className="rounded-lg border border-line bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold text-ink">VibeMarket app</h2>
      <p className="mt-1 text-sm text-muted">Install VibeMarket on your phone for quick access from your home screen. Optional — the website works fully without it.</p>
      <div className="mt-4">
        <InstallAppButton iosHint className="inline-flex min-h-[44px] items-center rounded-md border border-[#c5c6c9] bg-white px-5 py-2.5 font-semibold text-ink transition hover:border-ink" />
      </div>
    </section>

    <section>
      <h2 className="mb-4 text-xl font-bold">Recently Viewed</h2>
      {recent.length ? <div className={productGrid}>{recent.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        : <EmptyState title="Nothing viewed yet" text="Products you open will appear here so you can find them again quickly." />}
    </section>
  </div>;
}
