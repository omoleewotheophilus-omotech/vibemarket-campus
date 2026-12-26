"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, btnPrimary, inputCls, labelCls } from "@/lib/client";

function Shell({ title, sub, children }: any) {
  return <div className="mx-auto max-w-[440px] px-4 py-6 sm:py-14">
    <div className="rounded-lg border border-line bg-white p-5 sm:p-8">
      <h1 className="text-[24px] font-bold leading-tight text-ink">{title}</h1>
      {sub && <p className="mt-1.5 text-[15px] text-muted">{sub}</p>}
      <div className="mt-6">{children}</div>
    </div>
  </div>;
}
const Err = ({ e }: { e: string }) => e ? <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{e}</p> : null;

function RegisterInner({ role: roleParam, next }: { role?: string; next?: string }) {
  const router = useRouter();
  const [role, setRole] = useState(roleParam === "seller" ? "seller" : "buyer");
  const [campuses, setCampuses] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", campusId: "lasustech" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api("/api/bootstrap").then((d) => setCampuses(d.campuses)).catch(() => {}); }, []);
  return <Shell title="Create your account" sub="Join VibeMarket — your campus marketplace across Lagos. Only your name, email, campus and a password are needed; store details come later and can be skipped.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
      try { await api("/api/auth/register", { method: "POST", body: JSON.stringify({ ...form, role }) });
        const requested = next;
        const dest = requested && requested.startsWith("/") && !requested.startsWith("//")
          ? requested : (role === "seller" ? "/sell/store" : "/explore");
        router.push(`/verify-email?next=${encodeURIComponent(dest)}`); router.refresh();
      } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
        {([["buyer", "Buyer", "Shop & order"], ["seller", "Seller", "Open a storefront"]] as const).map(([r, t, d]) =>
          <button type="button" key={r} onClick={() => setRole(r)}
            className={`rounded-md border p-3.5 text-left transition ${role === r ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-[#c5c6c9] hover:border-ink"}`}>
            <span className="block font-bold">{t}</span><span className="text-[13px] text-muted">{d}</span>
          </button>)}
      </div>
      <div><label className={labelCls}>Full name</label><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div><label className={labelCls}>Phone (optional)</label><input type="tel" inputMode="tel" autoComplete="tel" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0803 000 0000" /></div>
      <div><label className={labelCls}>Your campus</label>
        <select className={inputCls} value={form.campusId} onChange={(e) => setForm({ ...form, campusId: e.target.value })}>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.name} ({c.city})</option>)}
        </select></div>
      <div><label className={labelCls}>Password (min. 8 characters)</label><input className={inputCls} type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
      <Err e={error} />
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Creating account…" : role === "seller" ? "Create seller account" : "Create buyer account"}</button>
      <p className="text-center text-sm text-gray-600">Already have an account? <Link href="/login" className="inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline">Log in</Link></p>
    </form>
  </Shell>;
}
export const RegisterForm = (props: { role?: string; next?: string }) => <RegisterInner {...props} />;

function LoginInner({ next }: { next?: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return <Shell title="Welcome back" sub="Log in to shop, sell and track your orders.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError("");
      try { await api("/api/auth/login", { method: "POST", body: JSON.stringify(form) });
        router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/explore"); router.refresh();
      } catch (err: any) { setError(err.message); setBusy(false); } }}>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div><label className={labelCls}>Password</label><input className={inputCls} type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
      <Err e={error} />
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Logging in…" : "Log in"}</button>
      <p className="flex justify-between text-sm">
        <Link href="/forgot-password" className="-ml-1 inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline">Forgot password?</Link>
        <Link href="/register" className="-mr-1 inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline">Create account</Link>
      </p>
    </form>
  </Shell>;
}
export const LoginForm = (props: { next?: string }) => <LoginInner {...props} />;

export function ForgotForm() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  return <Shell title="Reset your password" sub="Enter your account email and we will send a reset link.">
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true);
      try { const d = await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email }) }); setMsg(d.message); }
      catch (err: any) { setMsg(err.message); } setBusy(false); }}>
      <div><label className={labelCls}>Email</label><input className={inputCls} type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {msg && <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900">{msg}</p>}
      <button disabled={busy} className={btnPrimary + " w-full py-3"}>{busy ? "Sending…" : "Send reset link"}</button>
      <p className="text-center text-sm"><Link href="/login" className="inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline">Back to log in</Link></p>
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

function VerifyEmailInner() {
  const router = useRouter(); const params = useSearchParams();
  const next = params.get("next") || "/explore";
  const [state, setState] = useState<any>(null); // bootstrap payload
  const [code, setCode] = useState("");
  const [error, setError] = useState(""); const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => { api("/api/bootstrap").then((d) => {
    setState(d);
    const last = d.emailVerification?.lastSentAt ? Date.parse(d.emailVerification.lastSentAt) : 0;
    if (last) setCooldown(Math.max(0, Math.ceil((last + 60_000 - Date.now()) / 1000)));
  }).catch(() => setState({ user: null })); }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown > 0]);

  if (!state) return <Shell title="Verify your email"><p className="text-[15px] text-muted">Loading…</p></Shell>;
  const user = state.user;
  const configured = state.emailVerification?.configured;

  if (!user) return <Shell title="Verify your email" sub="Log in first, then enter the 6-digit code we sent to your email.">
    <Link href="/login?next=/verify-email" className={btnPrimary + " w-full py-3"}>Log in</Link>
  </Shell>;

  if (done || user.emailVerified) return <Shell title="Email verified" sub={`${user.email} is verified. You can now shop, message sellers and sell on VibeMarket.`}>
    <div className="space-y-4">
      <p className="rounded-lg bg-green-50 px-4 py-3 text-sm font-medium text-green-800">Your email address has been verified.</p>
      <button className={btnPrimary + " w-full py-3"} onClick={() => { router.push(next); router.refresh(); }}>Continue</button>
    </div>
  </Shell>;

  if (!configured) return <Shell title="Verify your email" sub={`Account created for ${user.email}.`}>
    <div className="space-y-4">
      <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm leading-relaxed text-brand-900">
        Email verification will activate once email sending is configured on VibeMarket.
        Until then, no code is needed and you can keep using your account normally.
      </p>
      <button className={btnPrimary + " w-full py-3"} onClick={() => { router.push(next); router.refresh(); }}>Continue to VibeMarket</button>
    </div>
  </Shell>;

  return <Shell title="Verify your email" sub={`We sent a 6-digit code to ${user.email}. Enter it below — it expires in 15 minutes.`}>
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); setMsg("");
      try { await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ code }) });
        setDone(true); router.refresh();
      } catch (err: any) { setError(err.message); } setBusy(false); }}>
      <div>
        <label className={labelCls} htmlFor="verify-code">Verification code</label>
        <input id="verify-code" className={inputCls + " h-14 text-center text-[26px] font-bold tracking-[10px]"}
          inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} required
          placeholder="000000" value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      </div>
      <Err e={error} />
      {msg && <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-900">{msg}</p>}
      <button disabled={busy || code.length !== 6} className={btnPrimary + " w-full py-3"}>
        {busy ? "Verifying…" : "Verify email"}</button>
      <p className="text-center text-sm text-gray-600">
        Didn’t get the code?{" "}
        <button type="button" disabled={cooldown > 0}
          className="inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
          onClick={async () => { setError(""); setMsg("");
            try { const d = await api("/api/auth/resend-verification", { method: "POST", body: "{}" });
              setMsg(d.message || "A new code was sent."); setCooldown(60);
            } catch (err: any) { setError(err.message); } }}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
      </p>
      <p className="text-center text-[13px] text-muted">Check your spam folder if the email does not arrive within a few minutes.</p>
      <p className="rounded-lg bg-gray-50 px-4 py-3 text-center text-[13px] leading-relaxed text-gray-600">
        Email verification is required before you can open a store, list products, message or order —
        it keeps fake accounts out. You can browse now and verify later.
        <Link href="/explore" className="ml-1 inline-flex min-h-[44px] items-center px-1 font-semibold text-brand-700 hover:underline">
          Do this later — browse first</Link>
      </p>
    </form>
  </Shell>;
}
export const VerifyEmailForm = () => <Suspense><VerifyEmailInner /></Suspense>;
