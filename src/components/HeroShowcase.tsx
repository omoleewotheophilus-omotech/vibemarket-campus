"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatNaira } from "@/lib/types";

export interface ShowcaseItem {
  id: string; name: string; price: number; image: string | null;
  storeName: string; campus: string; category: string;
}

/**
 * Animated hero showcase: a 2x2 grid of real listed products that rotates
 * through the fair pool (see lib/showcase.ts) — one step every 3 seconds,
 * crossfading. New listings join via a light refresh every 60 seconds.
 * Pauses on hover/touch/focus and when the tab is hidden; with
 * prefers-reduced-motion it stays static. Fixed aspect tiles = no layout shift.
 */
export default function HeroShowcase({ initial }: { initial: ShowcaseItem[] }) {
  const [items, setItems] = useState<ShowcaseItem[]>(initial);
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Rotate.
  useEffect(() => {
    if (reduced || paused || items.length <= 4) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") setOffset((o) => o + 1);
    }, 3000);
    return () => clearInterval(t);
  }, [reduced, paused, items.length]);

  // Fresh listings join the rotation without a page reload.
  useEffect(() => {
    const refresh = async () => {
      try {
        const res = await fetch("/api/home/showcase", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length) {
          setItems((prev) => {
            const prevIds = prev.map((i) => i.id).join(",");
            const nextIds = data.items.map((i: ShowcaseItem) => i.id).join(",");
            return prevIds === nextIds ? prev : data.items;
          });
        }
      } catch { /* keep showing current pool */ }
    };
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, []);

  if (!items.length) return null;
  const tiles = [0, 1, 2, 3].map((i) => items[(offset + i) % items.length]);

  return <div
    className="grid grid-cols-2 gap-3 sm:gap-4"
    role="region" aria-label="Products listed on VibeMarket"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
    onTouchStart={() => {
      setPaused(true);
      if (touchTimer.current) clearTimeout(touchTimer.current);
      touchTimer.current = setTimeout(() => setPaused(false), 6000);
    }}>
    {tiles.map((p, i) => (
      <Link key={`${i}-${p.id}`} href={`/product/${p.id}`}
        className={`group relative block overflow-hidden rounded-lg border border-line bg-white shadow-card ${i % 2 ? "sm:mt-6" : ""}`}
        aria-label={`${p.name}, ${formatNaira(p.price)}, from ${p.storeName}`}>
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-brand-50">
          {p.image
            ? <img src={p.image} alt="" loading={i < 4 && offset === 0 ? "eager" : "lazy"}
                className="vm-hero-fade h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
            : <span className="vm-hero-fade flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-100 to-brand-50 px-3 text-center text-sm font-bold text-brand-700">
                {p.category}</span>}
          <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-bold text-brand-700 shadow-sm">
            {formatNaira(p.price)}</span>
        </span>
        <span className="block px-3 py-2.5">
          <span className="block truncate text-sm font-semibold text-ink group-hover:text-brand-700">{p.name}</span>
          <span className="block truncate text-[12px] text-muted">{p.storeName}{p.campus ? ` · ${p.campus}` : ""}</span>
        </span>
      </Link>
    ))}
    <style>{`@keyframes vmHeroFade{from{opacity:.25;transform:scale(1.02)}to{opacity:1;transform:scale(1)}}
      .vm-hero-fade{animation:vmHeroFade .7s ease both}
      @media (prefers-reduced-motion: reduce){.vm-hero-fade{animation:none}}`}</style>
  </div>;
}
