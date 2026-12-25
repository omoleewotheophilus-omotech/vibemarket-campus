"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { formatMessageTime } from "@/lib/time";
import { api, compressImage, inputCls } from "@/lib/client";
import { BuyerRatingLine } from "@/components/ui";

export default function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [me, setMe] = useState<any>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const load = () => api(`/api/conversations/${id}`).then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    api("/api/bootstrap").then((d) => setMe(d.user)).catch(() => {});
    api(`/api/conversations/${id}/read`, { method: "POST", body: "{}" }).catch(() => {});
    const t = setInterval(() => { load(); api(`/api/conversations/${id}/read`, { method: "POST", body: "{}" }).catch(() => {}); }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [data?.messages?.length]);

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16 text-center"><h1 className="text-xl font-bold">Conversation not available</h1><p className="text-gray-600 mt-2">{error}</p></div>;
  if (!data) return <p className="py-16 text-center text-muted">Loading chat…</p>;
  const c = data.conversation;

  async function send(imageDataUrl?: string) {
    if (!text.trim() && !imageDataUrl) return;
    try {
      await api(`/api/conversations/${id}/messages`, { method: "POST", body: JSON.stringify({ text, imageDataUrl }) });
      setText(""); load();
    } catch (e: any) { alert(e.message); }
  }

  return <div className="mx-auto flex max-w-2xl flex-col px-4 py-5" style={{ minHeight: "calc(100dvh - 180px)" }}>
    <div className="flex items-center gap-3 border-b border-line pb-3">
      <Link href="/messages" aria-label="Back to messages" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-brand-700 hover:bg-gray-100">←</Link>
      <div className="min-w-0">
        <h1 className="truncate font-bold leading-tight">{c.isBuyer ? c.storeName : c.otherName}</h1>
        <p className="truncate text-[13px] text-muted">{c.productName || (c.orderId ? "About your order" : "VibeMarket chat")}
          {c.orderId && <> · <Link href={`/orders/${c.orderId}`} className="font-semibold text-brand-700 hover:underline">View order</Link></>}</p>
        {!c.isBuyer && c.buyerRating && <p className="mt-0.5 flex flex-wrap items-center gap-x-2">
          <BuyerRatingLine rating={c.buyerRating} />
          {c.buyerReliability && <span className="text-[13px] text-muted">
            · {c.buyerReliability.completedOrders} completed order{c.buyerReliability.completedOrders === 1 ? "" : "s"}
            {c.buyerReliability.noShows > 0 && <span className="font-medium text-amber-800"> · {c.buyerReliability.noShows} no-show{c.buyerReliability.noShows === 1 ? "" : "s"}</span>}
          </span>}</p>}
      </div>
    </div>
    <p className="mt-3 rounded-lg bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
      Agree payment here in chat and pay the seller directly. VibeMarket does not process or guarantee payments —
      after paying, upload your payment screenshot on the order page so the seller can confirm it.
    </p>
    <div className="flex-1 space-y-2.5 py-4">
      {data.messages.length === 0 && <p className="py-8 text-center text-muted text-sm">Say hello — ask about the product, price, delivery or campus collection.</p>}
      {data.messages.map((m: any) => {
        const mine = me && m.senderId === me.id;
        return <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
          <div className={`max-w-[85%] rounded-lg px-4 py-2.5 sm:max-w-[80%] ${mine ? "bg-brand-600 text-white rounded-br-md" : "bg-white border border-line shadow-card rounded-bl-md"}`}>
            {m.imageDataUrl && <img src={m.imageDataUrl} alt="Shared image" className="mb-1.5 max-h-64 w-full max-w-full rounded-lg object-cover" />}
            {m.text && <p className="vm-wrap whitespace-pre-line text-[15px]">{m.text}</p>}
            <p className={`mt-1 text-[11px] ${mine ? "text-brand-100" : "text-muted"}`}>{formatMessageTime(m.createdAt)}</p>
          </div>
        </div>;
      })}
      <div ref={bottom} />
    </div>
    <form className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] sm:bottom-4 flex items-end gap-1.5 sm:gap-2 rounded-lg border border-gray-200 bg-white p-2 shadow-card"
      onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-lg hover:bg-gray-100" title="Attach image" aria-label="Attach image"><svg className="h-5 w-5 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 12.5-8.5 8.5a5 5 0 0 1-7-7L14 5.5a3.5 3.5 0 0 1 5 5l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5L15.5 9" /></svg>
        <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; if (f) send(await compressImage(f, 1000, 0.82)); e.target.value = ""; }} />
      </label>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} placeholder="Write a message…"
        className="min-h-[44px] min-w-0 flex-1 resize-none px-2 py-2.5 text-base outline-none sm:text-[15px]"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
      <button className="min-h-[44px] shrink-0 rounded-md bg-brand-600 px-4 py-2.5 font-bold text-white hover:bg-brand-700 sm:px-5">Send</button>
    </form>
  </div>;
}
