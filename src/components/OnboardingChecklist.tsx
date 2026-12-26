"use client";
import Link from "next/link";
import { useState } from "react";
import { api, btnPrimary } from "@/lib/client";

/** Seller setup checklist. Steps come from the server (derived from real
 *  account/store/product state); this card only renders + dismisses. */
export default function OnboardingChecklist({ initial }: { initial: any }) {
  const [data, setData] = useState<any>(initial);
  const [busy, setBusy] = useState(false);
  if (!data || data.dismissed) return null;

  async function act(action: string, step?: string) {
    setBusy(true);
    try {
      const d = await api("/api/me/onboarding", { method: "POST", body: JSON.stringify({ action, step }) });
      setData(d.onboarding);
    } catch { /* keep current state */ } finally { setBusy(false); }
  }

  if (data.complete) return (
    <section className="rounded-lg border border-green-200 bg-green-50 p-4 shadow-card sm:p-5" aria-label="Store setup complete">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-green-900">🎉 Your store setup is complete</h2>
          <p className="mt-1 text-sm text-green-800">
            Email verified, store live, products listed, link shared, notifications on.
            Now reply fast and share your store link every day to win buyers.</p>
        </div>
        <button disabled={busy} onClick={() => act("dismiss")}
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-md bg-green-700 px-5 py-2.5 font-semibold text-white transition hover:bg-green-800">
          Done</button>
      </div>
    </section>
  );

  return (
    <section className="rounded-lg border border-brand-200 bg-white p-4 shadow-card sm:p-5" aria-label="Set up your store">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Set up your store</h2>
          <p className="mt-0.5 text-sm text-muted">
            {data.doneCount} of {data.total} steps done. Optional steps can be skipped — nothing here locks your store.</p>
        </div>
        <button disabled={busy} onClick={() => act("dismiss")} aria-label="Dismiss setup checklist"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-gray-100 hover:text-ink">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100" role="progressbar"
        aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${data.percent}%` }} />
      </div>
      <p className="mt-1.5 text-[13px] font-semibold text-brand-700">{data.percent}% complete</p>

      <ol className="mt-4 space-y-2">
        {data.steps.map((step: any) => (
          <li key={step.key} className={`flex flex-wrap items-start gap-3 rounded-lg border px-3.5 py-3 ${
            step.done ? "border-line bg-gray-50" : "border-brand-100 bg-brand-50/50"}`}>
            <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
              step.done ? "bg-green-600 text-white" : "border-2 border-brand-300 bg-white text-brand-700"}`}>
              {step.done ? "✓" : ""}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm font-semibold ${step.done ? "text-muted line-through" : "text-ink"}`}>
                {step.label}{step.skipped && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-muted">Skipped</span>}
                {!step.done && step.optional && !step.skipped && <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Optional</span>}</span>
              {!step.done && !step.skipped && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{step.hint}</span>}
              {!step.done && step.optional && (
                <button type="button" disabled={busy}
                  onClick={() => act(step.skipped ? "unskip" : "skip", step.key)}
                  className="-ml-2 inline-flex min-h-[44px] items-center whitespace-nowrap px-2 text-[13px] font-semibold text-brand-700 hover:underline">
                  {step.skipped ? "Undo skip" : "Skip for now"}</button>)}
            </span>
            {!step.done && !step.skipped && data.nextStep?.key === step.key && (
              <Link href={step.href} className={`${btnPrimary} ml-9 w-[calc(100%-2.25rem)] shrink-0 !px-4 !py-2 text-sm sm:ml-0 sm:w-auto`}>{step.cta}</Link>)}
            {!step.done && step.skipped && (
              <Link href={step.href} className="inline-flex min-h-[44px] shrink-0 items-center px-2 text-sm font-semibold text-brand-700 hover:underline">Do it</Link>)}
          </li>
        ))}
      </ol>
      {data.nextStep && (
        <p className="mt-3 text-sm text-muted">Next step: <strong className="text-ink">{data.nextStep.label}</strong></p>)}
    </section>
  );
}
