"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function HeroSearch() {
  const router = useRouter(); const [q, setQ] = useState("");
  return <form className="mt-7 flex w-full max-w-[620px] overflow-hidden rounded-md border border-[#c5c6c9] bg-white transition focus-within:border-ink"
    onSubmit={(e) => { e.preventDefault(); router.push(`/explore?search=${encodeURIComponent(q)}`); }}>
    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “sneakers”, “iPhone”, “jollof”, “textbooks”…"
      className="h-[52px] min-w-0 flex-1 px-3.5 text-base sm:px-4 text-ink placeholder:text-muted outline-none" aria-label="Search VibeMarket" />
    <button className="min-h-[52px] shrink-0 bg-brand-600 px-4 sm:px-6 text-[15px] font-semibold text-white transition hover:bg-brand-700">Search</button>
  </form>;
}
