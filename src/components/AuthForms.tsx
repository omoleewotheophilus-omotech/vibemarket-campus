"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, btnPrimary, inputCls, labelCls } from "@/lib/client";

function Shell({ title, sub, children }: any) {
  return <div className="mx-auto max-w-[440px] px-4 py-10 sm:py-14">
    <div className="rounded-lg border border-line bg-white p-6 sm:p-8">
      <h1 className="text-[24px] font-bold leading-tight text-ink">{title}</h1>
      {sub && <p className="mt-1.5 text-[15px] text-muted">{sub}</p>}
      <div className="mt-6">{children}</div>
    </div>
  </div>;
}
const Err = ({ e }: { e: string }) => e ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{e}</p> : null;

function RegisterInner() {
  const router = useRouter(); const params = useSearchParams();
  const [role, setRole] = useState(params.get("role") === "seller" ? "seller" : "buyer");
  const [campuses, setCampuses] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", campusId: "lasustech" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api("/api/bootstrap").then((d) => setCampuses(d.campuses)).catch(() => {}); }, []);
  return <Shell title="Create your account" sub="Join VibeMarket — your campus marketplace across Lagos.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
      try { await api("/api/auth/register", { method: "POST", body: JSON.stringify({ ...form, role }) });
        router.push(role === "seller" ? "/sell/store" : "/explore"); router.refresh();
      } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
        {([["buyer", "Buyer", "Shop & order"], ["seller", "Seller", "Open a storefront"]] as const).map(([r, t, d]) =>
          <button type="button" key={r} onClick={() => setRole(r)}
            className={`rounded-md border p-3.5 text-left transition ${role === r ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-[#c5c6c9] hover:border-ink"}`}>
            <span className="block font-bold">{t}</span><span className="text-[13px] text-muted">{d}</span>
          </button>)}
      </div>
      <div><label className={labelCls}>Full name</label><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div><label className={labelCls}>Phone (optional)</label><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0803 000 0000" /></div>
      <div><label className={labelCls}>Your campus</label>
        <select className={inputCls} value={form.campusId} onChange={(e) => setForm({ ...form, campusId: e.target.value })}>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.name} ({c.city})</option>)}
        </select></div>
      <div><label className={labelCls}>Password (min. 8 characters)</label><input className={inputCls} type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
      <Err e={error} />
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Creating account…" : role === "seller" ? "Create seller account" : "Create buyer account"}</button>
      <p className="text-center text-sm text-gray-600">Already have an account? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></p>
    </form>
  </Shell>;
}
export const RegisterForm = () => <Suspense><RegisterInner /></Suspense>;

function LoginInner() {
  const router = useRouter(); const params = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return <Shell title="Welcome back" sub="Log in to shop, sell and track your orders.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
      try { await api("/api/auth/login", { method: "POST", body: JSON.stringify(form) });
        router.push(params.get("next") || "/explore"); router.refresh();
      } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div><label className={labelCls}>Password</label><input className={inputCls} type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
      <Err e={error} />
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Logging in…" : "Log in"}</button>
      <p className="flex justify-between text-sm">
        <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">Forgot password?</Link>
        <Link href="/register" className="font-semibold text-brand-700 hover:underline">Create account</Link>
      </p>
    </form>
  </Shell>;
}
export const LoginForm = () => <Suspense><LoginInner /></Suspense>;

export function ForgotForm() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  return <Shell title="Reset your password" sub="Enter your account email and we will send a reset link.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true);
      try { const d = await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email }) }); setMsg(d.message); }
      catch (err: any) { setMsg(err.message); } setBusy(false); }}>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {msg && <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900">{msg}</p>}
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Sending…" : "Send reset link"}</button>
      <p className="text-center text-sm"><Link href="/login" className="font-semibold text-brand-700 hover:underline">Back to log in</Link></p>
    </form>
  </Shell>;
}

function ResetInner() {
  const router = useRouter(); const params = useSearchParams();
  const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [done, setDone] = useState(false);
  return <Shell title="Choose a new password">
    {done ? <div className="space-y-4"><p className="rounded-lg bg-green-50 px-4 py-3 text-sm font-medium text-green-800">Password updated. You can now log in.</p>
      <Link href="/login" className={btnPrimary + " w-full py-3"}>Log in</Link></div>
    : <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setError("");
        try { await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ token: params.get("token") || "", password }) }); setDone(true); }
        catch (err: any) { setError(err.message); } }}>
        <div><label className={labelCls}>New password (min. 8 characters)</label>
          <input className={inputCls} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <Err e={error} />
        <button className={btnPrimary + " w-full py-3"}>Update password</button>
      </form>}
  </Shell>;
}
export const ResetForm = () => <Suspense><ResetInner /></Suspense>;
