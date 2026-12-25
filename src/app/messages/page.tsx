"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { BuyerRatingLine, EmptyState } from "@/components/ui";
import { formatRelative } from "@/lib/time";

export default function Messages() {
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => {
    const load = () => api("/api/conversations").then((d) => setItems(d.conversations)).catch(() => setItems([]));
    load(); const t = setInterval(load, 8000); return () => clearInterval(t);
  }, []);
  return <div className="mx-auto max-w-2xl px-4 py-7">
    <h1 className="text-2xl font-bold">Messages</h1>
    <p className="text-gray-600 text-sm mt-1">Chat with sellers and buyers right inside VibeMarket. Buyers start conversations; sellers reply.</p>
    <div className="mt-5 space-y-3">
      {items === null ? <p className="py-10 text-center text-muted">Loading…</p>
      : items.length === 0 ? <EmptyState title="No conversations yet"
          text="Found something you like? Tap “Message seller” on a product or storefront to start a chat."
          action={<Link href="/explore" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Explore products</Link>} />
      : items.map((c) => <Link key={c.id} href={`/messages/${c.id}`}
          className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-card hover:border-brand-200">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-100 font-bold text-brand-700">{(c.storeName || c.otherName).slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{c.isBuyer ? c.storeName : c.otherName}</span>
            {c.productName && <span className="block truncate text-[13px] font-medium text-muted">{c.productName}</span>}
            <span className="block truncate text-sm text-muted">{c.lastMessage || "Start the conversation…"}</span>
            {!c.isBuyer && c.buyerRating && <span className="block"><BuyerRatingLine rating={c.buyerRating} /></span>}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="whitespace-nowrap text-[12px] text-muted">{formatRelative(c.lastMessageAt)}</span>
            {c.unread > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[12px] font-bold text-white">{c.unread}</span>}
          </span>
        </Link>)}
    </div>
  </div>;
}
