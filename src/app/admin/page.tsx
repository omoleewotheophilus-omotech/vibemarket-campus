"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatRelative } from "@/lib/time";
import { api } from "@/lib/client";
import { formatNaira } from "@/lib/types";
import { ReviewKindBadge, Stars, StatusPill } from "@/components/ui";

const TABS = ["Overview", "Analytics", "Reports", "Users", "Listings", "Stores", "Verification", "Orders", "Reviews", "Backup", "Audit log"] as const;

export default function Admin() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [role, setRole] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [data, setData] = useState<any>({});
  const [reviewFilter, setReviewFilter] = useState<"all" | "seller" | "buyer">("all");
  const isFull = role === "full_admin";

  const load = useCallback(async () => {
    try {
      const stats = await api("/api/admin/stats");
      setRole(stats.adminRole);
      const [reports, users, listings, stores, verification, orders, audit, reviews, analytics] = await Promise.all([
        api("/api/admin/reports"), api("/api/admin/users"), api("/api/admin/listings"),
        api("/api/admin/stores"), api("/api/admin/verification"), api("/api/admin/orders"), api("/api/admin/audit"),
        api("/api/admin/reviews"),
        stats.adminRole === "full_admin" ? api("/api/admin/analytics").catch(() => null) : Promise.resolve(null),
      ]);
      const backup = stats.adminRole === "full_admin"
        ? await api("/api/admin/backup").catch(() => null) : null;
      setData({ stats: stats.stats, emailSendingConfigured: stats.emailSendingConfigured,
        reports: reports.reports, users: users.users, listings: listings.products,
        stores: stores.stores, verification: verification.submissions, orders: orders.orders, audit: audit.auditLog,
        reviews: reviews.reviews, analytics: analytics?.analytics || null,
        founding: stores.founding || null, backup: backup?.backup || null });
    } catch { setDenied(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<any>, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    try { await fn(); await load(); } catch (e: any) { alert(e.message); }
  }
  const patch = (path: string, body: any) => api(path, { method: "PATCH", body: JSON.stringify(body) });
  const del = (path: string) => api(path, { method: "DELETE", body: "{}" });
  const btn = "inline-flex min-h-[44px] items-center rounded-full border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold hover:border-brand-300 hover:text-brand-700";
  const danger = "inline-flex min-h-[44px] items-center rounded-full border border-red-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-red-700 hover:bg-red-50";

  if (denied) return <div className="mx-auto max-w-md px-4 py-16 text-center">
    <h1 className="text-2xl font-bold">Admin access required</h1>
    <p className="text-gray-600 mt-2">This area is for VibeMarket admins only.</p>
    <Link href="/admin/claim" className="mt-5 inline-flex rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Claim admin access</Link>
  </div>;
  if (!role) return <p className="py-16 text-center text-muted">Loading admin panel…</p>;
  const s = data.stats || {};

  return <div className="mx-auto max-w-site px-4 py-6 sm:py-7 lg:px-8">
    <h1 className="flex flex-wrap items-center gap-2 text-2xl sm:text-3xl font-bold">Admin Panel
      <span className="rounded-full bg-brand-600 px-2.5 py-1 text-[12px] font-bold text-white">
        {isFull ? "Full admin" : "Sub admin"}</span></h1>
    <nav className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Admin sections">
      {TABS.filter((t) => (t !== "Analytics" && t !== "Backup") || isFull).map((t) => <button key={t} onClick={() => setTab(t)}
        className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? "bg-brand-600 text-white" : "border border-brand-200 bg-white text-brand-700"}`}>{t}</button>)}
    </nav>

    {tab === "Overview" && isFull && data.emailSendingConfigured === false && (
      <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900" role="alert">
        <strong>Email sending not configured — verification enforcement is off.</strong>{" "}
        New users are not being asked to verify their email, and password-reset emails cannot be sent.
        Add the SMTP environment variables in the Vercel dashboard (SMTP_HOST, SMTP_PORT, SMTP_USER,
        SMTP_PASS, SMTP_FROM) and redeploy to switch email verification on automatically.
      </div>
    )}

    {tab === "Overview" && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[["Users", s.users], ["Sellers", s.sellers], ["Stores", s.stores], ["Products", s.products],
        ["Orders", s.orders], ["Open reports", s.openReports], ["Verification pending", s.pendingVerification],
        ["Conversations", s.conversations]].map(([t, v]) =>
        <div key={t as string} className="rounded-lg border border-line bg-white p-5 shadow-card">
          <p className="text-3xl font-bold text-brand-700">{v ?? "—"}</p><p className="text-sm text-muted mt-1">{t}</p></div>)}
      <div className="col-span-2 sm:col-span-4 rounded-lg border border-line bg-white p-5 shadow-card">
        <h2 className="font-bold mb-2">Orders by status</h2>
        <div className="flex flex-wrap gap-2">{Object.entries(s.ordersByStatus || {}).map(([k, v]: any) =>
          <span key={k} className="flex items-center gap-1.5"><StatusPill status={k} /><strong>{v}</strong></span>)}
          {Object.keys(s.ordersByStatus || {}).length === 0 && <span className="text-muted text-sm">No orders yet.</span>}</div>
      </div>
    </div>}

    {tab === "Reports" && <div className="mt-2 space-y-3">
      {(data.reports || []).length === 0 && <p className="text-muted">No reports.</p>}
      {(data.reports || []).map((r: any) => <div key={r.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
        <p className="vm-wrap font-bold">{r.targetType}: {r.targetName || r.targetId}
          <span className={`ml-2 rounded-full px-2 py-0.5 text-[12px] font-bold ${r.status === "open" ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>{r.status}</span></p>
        <p className="text-sm text-gray-600 mt-1">{r.reason}{r.details ? ` — ${r.details}` : ""}</p>
        <p className="text-[12px] text-muted mt-1">By {r.reporterName} · {formatRelative(r.createdAt)}</p>
        {r.status === "open" && <div className="mt-3 flex flex-wrap gap-2">
          <button className={btn} onClick={() => act(() => patch(`/api/admin/reports/${r.id}`, {}))}>Mark reviewed</button>
          {r.targetType === "product" && <>
            <button className={btn} onClick={() => act(() => patch(`/api/admin/reports/${r.id}`, { action: "hide_listing" }))}>Hide listing + resolve</button>
            <button className={danger} onClick={() => act(() => patch(`/api/admin/reports/${r.id}`, { action: "remove_listing" }), "Remove this listing permanently?")}>Remove listing + resolve</button>
          </>}
        </div>}
      </div>)}
    </div>}

    {tab === "Users" && <div className="mt-2 space-y-3">
      {(data.users || []).map((u: any) => <div key={u.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
        <p className="vm-wrap font-bold">{u.name} <span className="font-medium text-muted text-sm">{u.email}</span>
          {u.adminRole && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{u.adminRole}</span>}
          {u.emailVerified
            ? <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">Email verified</span>
            : <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Email not verified</span>}
          {u.isSuspended && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">Suspended</span>}</p>
        <p className="text-[13px] text-muted mt-0.5">{u.role}{u.storeName ? ` · ${u.storeName}` : ""} · {u.campusId} · joined {formatRelative(u.createdAt)} · warnings: {u.warnings}
          {u.reliability && <> · completed orders: {u.reliability.completedOrders} · no-shows: {u.reliability.noShows}
            · cancelled after confirm: {u.reliability.cancelledAfterConfirm}
            {u.reliability.warning && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">⚠ reliability warning</span>}</>}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!u.adminRole && <>
            <button className={btn} onClick={() => act(() => patch(`/api/admin/users/${u.id}`, { action: "warn", reason: prompt("Warning reason:") || "" }))}>Warn</button>
            {u.isSuspended
              ? <button className={btn} onClick={() => act(() => patch(`/api/admin/users/${u.id}`, { action: "unsuspend" }))}>Unsuspend</button>
              : <button className={danger} onClick={() => act(() => patch(`/api/admin/users/${u.id}`, { action: "suspend", reason: prompt("Suspension reason:") || "" }))}>Suspend</button>}
          </>}
          {isFull && !u.adminRole && <button className={btn} onClick={() => act(() => patch(`/api/admin/users/${u.id}`, { action: "promote_sub" }), `Make ${u.name} a sub admin?`)}>Promote to sub admin</button>}
          {isFull && u.adminRole === "sub_admin" && <>
            <button className={btn} onClick={() => act(() => patch(`/api/admin/users/${u.id}`, { action: "demote" }), `Remove sub-admin from ${u.name}?`)}>Demote</button>
            <button className={btn} onClick={() => { const pw = prompt("Set a new password for this sub-admin (min 10 chars):");
              if (pw) act(() => patch(`/api/admin/users/${u.id}`, { action: "reset_password", newPassword: pw })); }}>Reset password</button>
          </>}
          {isFull && u.adminRole !== "full_admin" && <button className={danger}
            onClick={() => act(() => del(`/api/admin/users/${u.id}`), `Delete user ${u.name} permanently?`)}>Delete user</button>}
        </div>
      </div>)}
    </div>}

    {tab === "Listings" && <div className="mt-2 space-y-3">
      {(data.listings || []).length === 0 && <p className="text-muted">No listings yet.</p>}
      {(data.listings || []).map((p: any) => <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card">
        <div className="min-w-0 flex-1">
          <Link href={`/product/${p.id}`} className="vm-wrap inline-flex min-h-[44px] items-center font-bold hover:text-brand-700">{p.name}</Link>
          <p className="text-[13px] text-muted">{p.storeName} · {formatNaira(p.price)} · {p.isAvailable ? "Available" : "Hidden/unavailable"} · {p.views} views · listed {formatRelative(p.createdAt)}</p>
        </div>
        {p.isAvailable
          ? <button className={btn} onClick={() => act(() => patch(`/api/admin/listings/${p.id}`, { action: "hide" }))}>Hide</button>
          : <button className={btn} onClick={() => act(() => patch(`/api/admin/listings/${p.id}`, { action: "unhide" }))}>Unhide</button>}
        <button className={danger} onClick={() => act(() => del(`/api/admin/listings/${p.id}`), `Remove "${p.name}" permanently?`)}>Remove</button>
      </div>)}
    </div>}

    {tab === "Stores" && <div className="mt-2 space-y-3">
      {data.founding && <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 shadow-card">
        <p className="font-bold text-amber-900">Founding Sellers: {data.founding.foundingCount} of {data.founding.limit}</p>
        <p className="mt-1 text-sm text-amber-900">The first {data.founding.limit} stores by creation order carry the Founding Seller badge
          automatically. {data.founding.spotsRemaining > 0
            ? `${data.founding.spotsRemaining} founding spot${data.founding.spotsRemaining === 1 ? "" : "s"} remaining.`
            : "All founding spots are taken."} You can grant or revoke founding, and choose featured stores for the homepage and campus pages. Every change is audit-logged.</p>
      </div>}
      {(data.stores || []).length === 0 && <p className="text-muted">No stores yet.</p>}
      {(data.stores || []).map((st: any) => <div key={st.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card">
        <div className="min-w-0 flex-1">
          <Link href={`/store/${st.slug}`} className="vm-wrap inline-flex min-h-[44px] items-center font-bold hover:text-brand-700">{st.name}</Link>
          {st.verified && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">✓ Verified</span>}
          {st.founding && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">★ Founding Seller{st.foundingRank ? ` #${st.foundingRank}` : ""}</span>}
          {st.featured && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">Featured</span>}
          <p className="text-[13px] text-muted">{st.ownerName} · {st.category} · {st.campusId} · {st.productCount} products · created {formatRelative(st.createdAt)}</p>
        </div>
        {isFull && <div className="flex flex-wrap gap-2">
          {st.featured
            ? <button className={btn} onClick={() => act(() => patch(`/api/admin/stores/${st.id}`, { action: "unfeature" }))}>Unfeature</button>
            : <button className={btn} onClick={() => act(() => patch(`/api/admin/stores/${st.id}`, { action: "feature" }))}>Feature store</button>}
          {st.founding
            ? <button className={btn} onClick={() => act(() => patch(`/api/admin/stores/${st.id}`, { action: "revoke_founding" }), `Revoke Founding Seller badge from ${st.name}?`)}>Revoke founding</button>
            : <button className={btn} onClick={() => act(() => patch(`/api/admin/stores/${st.id}`, { action: "grant_founding" }), `Grant Founding Seller badge to ${st.name}?`)}>Grant founding</button>}
          <button className={danger} onClick={() => act(() => del(`/api/admin/stores/${st.id}`), `Remove store "${st.name}" and its products?`)}>Remove store</button>
        </div>}
      </div>)}
    </div>}

    {tab === "Verification" && <div className="mt-2 space-y-3">
      {(data.verification || []).length === 0 && <p className="text-muted">No verification submissions.</p>}
      {(data.verification || []).map((v: any) => <div key={v.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
        <p className="font-bold">{v.storeName || v.userName} <span className="font-medium text-muted text-sm">{v.documentType} · {v.status}</span></p>
        {v.note && <p className="text-sm text-gray-600 mt-1">{v.note}</p>}
        {v.documentDataUrl && <img src={v.documentDataUrl} alt="Verification document" className="mt-3 max-h-72 w-full max-w-full rounded-lg border border-line object-contain" />}
        <p className="text-[12px] text-muted mt-2">{formatRelative(v.createdAt)} · document is private, never shown publicly</p>
        {v.status === "pending" && <div className="mt-3 flex flex-wrap gap-2">
          <button className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700"
            onClick={() => act(() => patch(`/api/admin/verification/${v.id}`, { status: "approved" }), "Approve verification? The store gets the Verified badge.")}>Approve → Verified badge</button>
          <button className={danger} onClick={() => act(() => patch(`/api/admin/verification/${v.id}`, { status: "rejected" }))}>Reject</button>
        </div>}
      </div>)}
    </div>}

    {tab === "Orders" && <div className="mt-2 space-y-3">
      {(data.orders || []).length === 0 && <p className="text-muted">No orders yet.</p>}
      {(data.orders || []).map((o: any) => <Link key={o.id} href={`/orders/${o.id}`}
        className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card">
        <span className="min-w-0 flex-1"><span className="font-bold">{o.productName}</span>
          <span className="block text-[13px] text-muted">{o.reference} · {o.storeName} · {o.buyerName} · {formatNaira(o.total)} · ordered {formatRelative(o.createdAt)}</span></span>
        <StatusPill status={o.status} /></Link>)}
    </div>}

    {tab === "Analytics" && isFull && (() => {
      const a = data.analytics;
      if (!a) return <p className="mt-4 text-muted">Analytics could not be loaded.</p>;
      const card = (t: string, v: any, sub?: string) =>
        <div key={t} className="min-w-0 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <p className="vm-wrap text-2xl font-bold text-brand-700 sm:text-3xl">{v ?? "—"}</p>
          <p className="text-sm text-muted mt-1">{t}</p>
          {sub && <p className="text-[12px] text-muted">{sub}</p>}</div>;
      const maxDaily = Math.max(1, ...a.traffic.daily.map((d: any) => d.pageViews));
      const list = (title: string, items: any[]) =>
        <div className="min-w-0 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <h3 className="font-bold mb-3">{title}</h3>
          {items.length === 0 ? <p className="text-sm text-muted">No data yet — this fills in as people visit.</p>
            : <ul className="space-y-2">{items.map((i: any) =>
              <li key={i.name} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{i.name}</span>
                <span className="h-2.5 shrink-0 rounded-full bg-brand-500" style={{ width: `${Math.max(6, (i.count / items[0].count) * 64)}px` }} />
                <strong className="w-8 text-right">{i.count}</strong></li>)}</ul>}
        </div>;
      const funnelMax = Math.max(1, a.funnel30.pageViews);
      return <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="min-w-0">
            <h3 className="font-bold">Weekly seller summary</h3>
            <p className="mt-0.5 text-sm text-muted">Sellers automatically get a weekly digest of their real views,
              messages, orders and reviews (in-app, push and email), plus a nudge if inactive for 14+ days.
              Opening this Analytics tab sends any that are due.</p>
          </div>
          <button className="inline-flex min-h-[44px] shrink-0 items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700"
            onClick={() => act(async () => {
              const r = await api("/api/admin/digest/send", { method: "POST", body: JSON.stringify({ force: true }) });
              alert(`Sent ${r.digestsSent} seller digest${r.digestsSent === 1 ? "" : "s"}, ${r.nudgesSent} inactivity nudge${r.nudgesSent === 1 ? "" : "s"} and ${r.emailsSent} email${r.emailsSent === 1 ? "" : "s"}.`);
            }, "Send the weekly summary to all sellers now? Sellers who turned it off will not receive it.")}>
            Send weekly seller digest now</button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {card("Visitors today", a.traffic.today.visitors, `${a.traffic.today.pageViews} page views`)}
          {card("Visitors (7 days)", a.traffic.last7.visitors, `${a.traffic.last7.pageViews} page views`)}
          {card("Visitors (30 days)", a.traffic.last30.visitors, `${a.traffic.last30.pageViews} page views`)}
          {card("Signups (30 days)", a.growth.signups30, `${a.growth.signups7} in last 7 days · ${a.growth.totalUsers} total`)}
          {card("New stores (30 days)", a.growth.newStores30, `${a.growth.totalStores} total · ${a.growth.activeSellers30} active sellers`)}
          {card("New products (30 days)", a.growth.newProducts30, `${a.growth.totalProducts} total`)}
          {card("Orders (30 days)", a.orders.last30,
            `${a.orders.completed30} completed${a.orders.completionRate30 != null ? ` · ${a.orders.completionRate30}% completion` : ""}`)}
          {card("Completed order value (30 days)", formatNaira(a.orders.completedOrderValue30),
            "Order value, not platform revenue")}
        </div>

        <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <h3 className="font-bold">Page views — last 30 days</h3>
          {a.traffic.last30.pageViews === 0
            ? <p className="mt-2 text-sm text-muted">No visits tracked yet. Tracking starts from today — check back tomorrow.</p>
            : <div className="mt-4 flex h-32 items-end gap-1" role="img" aria-label="Daily page views bar chart">
                {a.traffic.daily.map((d: any) =>
                  <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.day}: ${d.pageViews} views, ${d.visitors} visitors`}>
                    <span className="text-[10px] font-semibold text-muted">{d.pageViews || ""}</span>
                    <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(2, (d.pageViews / maxDaily) * 96)}px` }} />
                    <span className="hidden text-[9px] text-muted sm:block">{d.day.slice(8)}</span>
                  </div>)}
              </div>}
        </div>

        <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <h3 className="font-bold mb-3">Conversion funnel — last 30 days</h3>
          {[["Page views", a.funnel30.pageViews], ["Product views", a.funnel30.productViews],
            ["Orders placed", a.funnel30.orders], ["Orders completed", a.funnel30.completed]].map(([t, v]: any) =>
            <div key={t} className="mb-2.5 flex items-center gap-3 text-sm">
              <span className="w-28 shrink-0 sm:w-36">{t}</span>
              <span className="min-w-0 flex-1"><span className="block h-4 rounded bg-brand-500" style={{ width: `${Math.max(2, (v / funnelMax) * 100)}%` }} /></span>
              <strong>{v}</strong>
            </div>)}
          <p className="mt-2 text-[13px] text-muted">
            Pay on delivery: {a.orders.payOnDelivery30} orders · Pay before delivery: {a.orders.payBefore30} orders (30 days)</p>
        </div>

        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {list("Top products viewed (30 days)", a.topProducts)}
          {list("Top stores viewed (30 days)", a.topStores)}
          {list("Top searches (30 days)", a.topSearches)}
          {list("Top categories (30 days)", a.topCategories)}
          {list("Top campuses (30 days)", a.topCampuses)}
          {list("Where visitors come from (30 days)", a.traffic.referrers)}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {card("Open reports", a.trust.openReports)}
          {card("Disputed orders", a.trust.disputedOrders)}
          {card("No-show reports", a.trust.noShows)}
          {card("Reviews", a.trust.verifiedReviews + a.trust.customerReviews + (a.trust.buyerReviews || 0),
            `${a.trust.verifiedReviews} verified order · ${a.trust.customerReviews} customer · ${a.trust.buyerReviews || 0} seller→buyer${a.trust.blindReviews ? ` · ${a.trust.blindReviews} blind pending` : ""}`)}
        </div>
        <p className="text-[13px] text-muted">{a.note}</p>
      </div>;
    })()}

    {tab === "Reviews" && <div className="mt-2 space-y-3">
      <div className="inline-flex flex-wrap rounded-full border border-gray-200 bg-white p-1 text-sm font-semibold">
        {([["all", "All reviews"], ["seller", "Reviews of sellers"], ["buyer", "Reviews of buyers"]] as const).map(([k, label]) =>
          <button key={k} onClick={() => setReviewFilter(k)}
            className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 ${reviewFilter === k ? "bg-brand-600 text-white" : "text-gray-600"}`}>{label}</button>)}
      </div>
      {(data.reviews || []).filter((r: any) => reviewFilter === "all"
        || (reviewFilter === "buyer" ? r.direction === "seller_to_buyer" : r.direction !== "seller_to_buyer")).length === 0
        && <p className="text-muted">No reviews in this view yet.</p>}
      {(data.reviews || []).filter((r: any) => reviewFilter === "all"
        || (reviewFilter === "buyer" ? r.direction === "seller_to_buyer" : r.direction !== "seller_to_buyer"))
        .map((r: any) => <div key={r.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} /><ReviewKindBadge kind={r.kind} />
          {r.blind && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">Blind — not revealed yet</span>}
          <span className="font-bold">{r.direction === "seller_to_buyer" ? `Buyer: ${r.buyerName}` : r.storeName}</span>
          {r.productName && <span className="text-sm text-muted">· {r.productName}</span>}</div>
        {r.tags?.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{r.tags.map((t: string) =>
          <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700">{t}</span>)}</p>}
        {r.text && <p className="mt-1 text-gray-700">{r.text}</p>}
        <p className="mt-1 text-[12px] text-muted">{r.direction === "seller_to_buyer"
          ? `By seller ${r.sellerName} (${r.storeName})` : `By ${r.buyerName}`} · {formatRelative(r.createdAt)}</p>
        <div className="mt-3">
          <button className={danger}
            onClick={() => act(() => del(`/api/admin/reviews/${r.id}`), "Remove this review permanently? This is recorded in the audit log.")}>
            Remove review</button>
        </div>
      </div>)}
    </div>}

    {tab === "Backup" && isFull && (() => {
      const b = data.backup;
      const dl = "inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700";
      const dlGhost = "inline-flex min-h-[44px] items-center rounded-md border border-[#c5c6c9] bg-white px-5 py-2.5 font-semibold text-ink transition hover:border-ink";
      return <div className="mt-4 space-y-4">
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900" role="alert">
          <strong>This file contains personal data</strong> — names, emails, phone numbers and order details.
          Store it safely (for example in your private Drive) and never share it publicly.
          Password hashes, tokens, payment screenshots and verification documents are excluded.
          This is <strong>export only</strong> — there is no automatic restore button.
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Users", b?.counts?.users], ["Stores", b?.counts?.stores], ["Products", b?.counts?.products],
            ["Orders", b?.counts?.orders], ["Reviews", (b?.counts?.reviews || 0) + (b?.counts?.buyerReviews || 0)],
            ["Reports", b?.counts?.reports], ["Conversations", b?.counts?.conversations],
            ["Database size", b ? `${(b.storageBytes / 1024).toFixed(0)} KB` : "—"]].map(([t, v]) =>
            <div key={t as string} className="min-w-0 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
              <p className="vm-wrap text-2xl font-bold text-brand-700 sm:text-3xl">{v ?? "—"}</p>
              <p className="text-sm text-muted mt-1">{t}</p></div>)}
        </div>
        <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
          <h3 className="font-bold">Download backup</h3>
          <p className="mt-1 text-sm text-muted">
            Last backup: {b?.lastBackupAt ? formatRelative(b.lastBackupAt) : "never"}.
            Recommended: download the full JSON backup weekly and keep the last few copies.</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a className={dl} href="/api/admin/backup/export?format=json" download>Download full backup (JSON)</a>
            <a className={dlGhost} href="/api/admin/backup/export?format=csv&kind=users" download>Users CSV</a>
            <a className={dlGhost} href="/api/admin/backup/export?format=csv&kind=stores" download>Stores CSV</a>
            <a className={dlGhost} href="/api/admin/backup/export?format=csv&kind=products" download>Products CSV</a>
            <a className={dlGhost} href="/api/admin/backup/export?format=csv&kind=orders" download>Orders CSV</a>
          </div>
          <p className="mt-3 text-[13px] text-muted">Every download is recorded in the audit log. Only the full admin can access backups — sub admins cannot.</p>
        </div>
      </div>;
    })()}

    {tab === "Audit log" && <div className="mt-2 space-y-2">
      {(data.audit || []).length === 0 && <p className="text-muted">No admin actions recorded yet.</p>}
      {(data.audit || []).map((a: any) => <div key={a.id} className="rounded-lg border border-line bg-white px-4 py-3 text-sm shadow-card">
        <strong>{a.actorName}</strong> <span className="text-muted">({a.actorRole})</span> — {a.action}
        <span className="vm-wrap text-muted"> · {a.targetType} {a.targetId}{a.reason ? ` · ${a.reason}` : ""}</span>
        <span className="block text-[12px] text-muted">{formatRelative(a.createdAt)}</span>
      </div>)}
    </div>}
  </div>;
}
