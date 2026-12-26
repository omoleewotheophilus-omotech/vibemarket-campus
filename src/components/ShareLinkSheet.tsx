"use client";
import { useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary } from "@/lib/client";

/**
 * Share-link bottom sheet. The full URL is the FIRST thing in the panel —
 * in a read-only field at the top, visible immediately on open with no
 * scrolling — followed by Copy, WhatsApp and native Share actions.
 * Used for share-store, get-review-link and product/store sharing.
 */
export function ShareLinkButton({ label, title, url, text, onShared, primary, note }: {
  label: string; title: string; url: string; text: string;
  onShared?: () => void; primary?: boolean; note?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Select the link so it is ready to copy and clearly visible.
    const t = setTimeout(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(0, 0); el.scrollLeft = 0; } }, 50);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; clearTimeout(t); };
  }, [open]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch { inputRef.current?.select(); document.execCommand?.("copy"); }
    setCopied(true); onShared?.();
    setTimeout(() => setCopied(false), 2500);
  };

  return <>
    <button type="button" onClick={() => setOpen(true)}
      className={(primary ? btnPrimary : btnGhost) + " min-h-[44px] flex-1 sm:flex-none"}>
      {label}
    </button>
    {open && <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={() => setOpen(false)}
        className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-md rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close share panel"
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-gray-100 hover:text-ink">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {/* Link first — visible immediately, no scrolling. */}
        <label className="sr-only" htmlFor="share-link-url">Your link</label>
        <input id="share-link-url" ref={inputRef} readOnly value={url}
          onClick={(e) => (e.target as HTMLInputElement).select()}
          className="h-12 w-full min-w-0 rounded-md border border-brand-200 bg-brand-50 px-3.5 text-[15px] font-medium text-brand-800 outline-none" />
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={copy} className={btnPrimary + " min-h-[48px] w-full"}>
            {copied ? "✓ Copied" : "Copy link"}</button>
          <a target="_blank" rel="noopener noreferrer" onClick={() => onShared?.()}
            href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-md bg-[#128c4a] px-5 py-2.5 font-semibold text-white transition hover:bg-[#0e7a3f]">
            WhatsApp</a>
        </div>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button type="button" className={btnGhost + " mt-2.5 min-h-[48px] w-full"}
            onClick={async () => { try { await navigator.share({ title, text, url }); onShared?.(); } catch { /* dismissed */ } }}>
            Share via other apps</button>)}
        <p className="mt-3 text-center text-[13px] text-muted">{note || "Anyone with this link can open it — no sign-up needed to view."}</p>
      </div>
    </div>}
  </>;
}
