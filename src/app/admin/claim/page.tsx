"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, btnPrimary, inputCls, labelCls } from "@/lib/client";

export default function AdminClaim() {
  const router = useRouter();
  const [code, setCode] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return <div className="mx-auto max-w-md px-4 py-12">
    <div className="rounded-lg border border-line bg-white p-7 shadow-card">
      <h1 className="text-2xl font-bold">Claim full admin access</h1>
      <p className="mt-2 text-gray-600 text-sm">Log in with the designated admin email, then enter the one-time claim code.
        The code works once and is disabled after claiming.</p>
      <form className="mt-5 space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
        try { await api("/api/admin/claim", { method: "POST", body: JSON.stringify({ code }) }); router.push("/admin"); }
        catch (err: any) { setError(err.message); setBusy(false); } }}>
        <div><label className={labelCls}>One-time claim code</label>
          <input className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} required placeholder="VM-ADMIN-…" autoComplete="off" /></div>
        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Claiming…" : "Claim admin access"}</button>
        <p className="text-center text-sm text-gray-600">Not logged in? <Link href="/login?next=/admin/claim" className="font-semibold text-brand-700 hover:underline">Log in</Link>
          {" · "}No account? <Link href="/register" className="font-semibold text-brand-700 hover:underline">Register</Link></p>
      </form>
    </div>
  </div>;
}
