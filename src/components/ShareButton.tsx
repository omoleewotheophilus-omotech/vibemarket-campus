"use client";
export default function ShareButton({ title, text }: { title: string; text: string }) {
  const url = typeof window !== "undefined" ? window.location.href : "";
  return <span className="inline-flex gap-2">
    <button className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-[#c5c6c9] bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-ink sm:flex-none"
      onClick={async () => {
        if (navigator.share) { try { await navigator.share({ title, text, url }); } catch {} }
        else { await navigator.clipboard.writeText(url); alert("Link copied!"); }
      }}>Share</button>
    <a className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-[#c5c6c9] bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-ink sm:flex-none" target="_blank" rel="noreferrer"
      href={`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`}>WhatsApp</a>
  </span>;
}
