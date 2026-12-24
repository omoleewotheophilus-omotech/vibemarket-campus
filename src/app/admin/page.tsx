"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatNaira } from "@/lib/types";
import { StatusPill } from "@/components/ui";

const TABS = ["Overview", "Reports", "Users", "Listings", "Stores", "Verification", "Orders", "Audit log"] as const;

export default function Admin() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [role, setRole] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [data, setData] = useState<any>({});
  const isFull = role === "full_admin";

  const load = useCallback(async () => {
    try {
      const stats = await api("/api/admin/stats");
      setRole(stats.adminRole);
      const [reports, users, listings, stores, verification, orders, audit] = await Promise.all([
        api("/api/admin/reports"), api("/api/admin/users"), api("/api/admin/listings"),
        api("/api/admin/stores"), api("/api/admin/verification"), api("/api/admin/orders"), api("/api/admin/audit"),
      ]);
      setData({ stats: stats.stats, emailSendingConfigured: stats.emailSendingConfigured,
        reports: reports.reports, users: users.users, listings: listings.products,
        stores: stores.stores, verification: verification.submissions, orders: orders.orders, audit: audit.auditLog });
    } catch { setDenied(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<any>, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    try { await fn(); await load(); } catch (e: any) { alert(e.message); }
  }
  const patch = (path: string, body: any) => api(path, { method: "PATCH", body: JSON.stringify(body) });
  const del = (path: string) => api(path, { method: "DELETE", body: "{}" });
  const btn = "rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[13px] font-semibold hover:border-brand-300 hover:text-brand-700";
  const danger = "rounded-full border border-red-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-red-700 hover:bg-red-50";

  if (denied) return <div className="mx-auto max-w-md px-4 py-16 text-center">
    <h1 className="text-2xl font-bold">Admin access required</h1>
    <p className="text-gray-600 mt-2">This area is for VibeMarket admins only.</p>
    <Link href="/admin/claim" className="mt-5 inline-flex rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Claim admin access</Link>
  </div>;
  if (!role) return <p className="py-16 text-center text-muted">Loading admin panel…</p>;
  const s = data.stats || {};

  return <div className="mx-auto max-w-site px-4 py-7">
    <h1 className="text-2xl sm:text-3xl font-bold">Admin Panel
      <span className="ml-2 align-middle rounded-full bg-brand-600 px-2.5 py-1 text-[12px] font-bold text-white">
        {isFull ? "Full admin" : "Sub admin"}</span></h1>
    <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
      {TABS.map((t) => <button key={t} onClick={() => setTab(t)}
        className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? "bg-brand-600 text-white" : "border border-brand-200 bg-white text-brand-700"}`}>{t}</button>)}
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
        <p className="font-bold">{r.targetType}: {r.targetName || r.targetId}
          <span className={`ml-2 rounded-full px-2 py-0.5 text-[12px] font-bold ${r.status === "open" ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>{r.status}</span></p>
        <p className="text-sm text-gray-600 mt-1">{r.reason}{r.details ? ` — ${r.details}` : ""}</p>
        <p className="text-[12px] text-muted mt-1">By {r.reporterName} · {new Date(r.createdAt).toLocaleString("en-NG")}</p>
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
        <p className="font-bold">{u.name} <span className="font-medium text-muted text-sm">{u.email}</span>
          {u.adminRole && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{u.adminRole}</span>}
          {u.emailVerified
            ? <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">Email verified</span>
            : <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">Email not verified</span>}
          {u.isSuspended && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">Suspended</span>}</p>
        <p className="text-[13px] text-muted mt-0.5">{u.role}{u.storeName ? ` · ${u.storeName}` : ""} · {u.campusId} · warnings: {u.warnings}</p>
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
          <Link href={`/product/${p.id}`} className="font-bold hover:text-brand-700">{p.name}</Link>
          <p className="text-[13px] text-muted">{p.storeName} · {formatNaira(p.price)} · {p.isAvailable ? "Available" : "Hidden/unavailable"} · {p.views} views</p>
        </div>
        {p.isAvailable
          ? <button className={btn} onClick={() => act(() => patch(`/api/admin/listings/${p.id}`, { action: "hide" }))}>Hide</button>
          : <button className={btn} onClick={() => act(() => patch(`/api/admin/listings/${p.id}`, { action: "unhide" }))}>Unhide</button>}
        <button className={danger} onClick={() => act(() => del(`/api/admin/listings/${p.id}`), `Remove "${p.name}" permanently?`)}>Remove</button>
      </div>)}
    </div>}

    {tab === "Stores" && <div className="mt-2 space-y-3">
      {(data.stores || []).length === 0 && <p className="text-muted">No stores yet.</p>}
      {(data.stores || []).map((st: any) => <div key={st.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card">
        <div className="min-w-0 flex-1">
          <Link href={`/store/${st.slug}`} className="font-bold hover:text-brand-700">{st.name}</Link>
          {st.verified && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">✓ Verified</span>}
          <p className="text-[13px] text-muted">{st.category} · {st.campusId} · {st.productCount} products</p>
        </div>
        {isFull && <button className={danger} onClick={() => act(() => del(`/api/admin/stores/${st.id}`), `Remove store "${st.name}" and its products?`)}>Remove store</button>}
      </div>)}
    </div>}

    {tab === "Verification" && <div className="mt-2 space-y-3">
      {(data.verification || []).length === 0 && <p className="text-muted">No verification submissions.</p>}
      {(data.verification || []).map((v: any) => <div key={v.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
        <p className="font-bold">{v.storeName || v.userName} <span className="font-medium text-muted text-sm">{v.documentType} · {v.status}</span></p>
        {v.note && <p className="text-sm text-gray-600 mt-1">{v.note}</p>}
        {v.documentDataUrl && <img src={v.documentDataUrl} alt="Verification document" className="mt-3 max-h-72 rounded-lg border border-line" />}
        <p className="text-[12px] text-muted mt-2">{new Date(v.createdAt).toLocaleString("en-NG")} · document is private, never shown publicly</p>
        {v.status === "pending" && <div className="mt-3 flex gap-2">
          <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700"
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
          <span className="block text-[13px] text-muted">{o.reference} · {o.storeName} · {o.buyerName} · {formatNaira(o.total)}</span></span>
        <StatusPill status={o.status} /></Link>)}
    </div>}

    {tab === "Audit log" && <div className="mt-2 space-y-2">
      {(data.audit || []).length === 0 && <p className="text-muted">No admin actions recorded yet.</p>}
      {(data.audit || []).map((a: any) => <div key={a.id} className="rounded-lg border border-line bg-white px-4 py-3 text-sm shadow-card">
        <strong>{a.actorName}</strong> <span className="text-muted">({a.actorRole})</span> — {a.action}
        <span className="text-muted"> · {a.targetType} {a.targetId}{a.reason ? ` · ${a.reason}` : ""}</span>
        <span className="block text-[12px] text-muted">{new Date(a.createdAt).toLocaleString("en-NG")}</span>
      </div>)}
    </div>}
  </div>;
}
