import Link from "next/link";
import type { Faq } from "@/lib/content";

/** Shared AEO/GEO content components — Fiverr-style, mobile-first. */

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden="true">›</span>}
          {item.href
            ? <Link href={item.href} className="inline-flex min-h-[32px] items-center hover:text-brand-700 hover:underline">{item.name}</Link>
            : <span aria-current="page" className="font-medium text-ink">{item.name}</span>}
        </span>
      ))}
    </nav>
  );
}

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-y divide-line rounded-lg border border-line bg-white">
      {faqs.map((f) => (
        <details key={f.q} className="group px-4 py-1 sm:px-5">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 py-2 text-[15px] font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{f.q}</span>
            <svg className="h-5 w-5 shrink-0 text-brand-600 transition group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="pb-4 text-[15px] leading-relaxed text-[#404145]">
            <p>{f.a}</p>
            {f.links && f.links.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {f.links.map((l) => (
                  <Link key={l.href + l.label} href={l.href} className="inline-flex min-h-[36px] items-center font-semibold text-brand-700 hover:underline">{l.label} →</Link>
                ))}
              </p>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}

export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2">
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-3 rounded-lg border border-line bg-white p-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
          <span className="min-w-0">
            <span className="block font-semibold text-ink">{s.title}</span>
            <span className="mt-0.5 block text-sm leading-relaxed text-[#62646a]">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export const pageWrap = "mx-auto max-w-site px-4 py-6 sm:py-10 lg:px-8";
export const h1Cls = "text-[26px] font-bold leading-tight tracking-tight text-ink sm:text-[34px]";
export const h2Cls = "text-xl font-bold text-ink sm:text-2xl";
export const leadCls = "mt-3 max-w-3xl text-base leading-relaxed text-[#404145] sm:text-lg";
export const bodyCls = "text-[15px] leading-relaxed text-[#404145]";
