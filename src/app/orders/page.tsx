"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { formatNaira } from "@/lib/types";
import { BuyerRatingLine, EmptyState, StatusPill } from "@/components/ui";
import { formatRelative } from "@/lib/time";

function OrdersInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("as") === "seller" ? "seller" : "buyer");
  const [orders, setOrders] = useState<any[] | null>(null);
  const [isSeller, setIsSeller] = useState(false);
  useEffect(() => { api("/api/bootstrap").then((d) => setIsSeller(d.user?.role === "seller")).catch(() => {}); }, []);
  useEffect(() => {
    setOrders(null);
    api(`/api/orders${tab === "seller" ? "?as=seller" : ""}`).then((d) => setOrders(d.orders)).catch(() => setOrders([]));
  }, [tab]);
  return <div className="mx-auto max-w-3xl px-4 py-7">
    <h1 className="text-2xl sm:text-3xl font-bold">{tab === "seller" ? "Orders Received" : "My Orders"}</h1>
    {isSeller && <div className="mt-4 inline-flex rounded-full border border-gray-200 bg-white p-1 text-sm font-semibold">
      {(["buyer", "seller"] as const).map((t) =>
        <button key={t} onClick={() => setTab(t)}
          className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 ${tab === t ? "bg-brand-600 text-white" : "text-gray-600"}`}>
          {t === "buyer" ? "My purchases" : "My store orders"}</button>)}
    </div>}
    <div className="mt-5 space-y-3">
      {orders === null ? <p className="py-10 text-center text-muted">Loading orders…</p>
      : orders.length === 0 ? <EmptyState
          title={tab === "seller" ? "No orders received yet" : "No orders yet"}
          text={tab === "seller" ? "When buyers order from your store, their orders will appear here for you to accept."
            : "Orders you place on VibeMarket will appear here with live tracking."}
          action={<Link href="/explore" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Explore products</Link>} />
      : orders.map((o) => <Link key={o.id} href={`/orders/${o.id}`}
          className="flex gap-3.5 rounded-lg border border-line bg-white p-4 shadow-card hover:border-brand-200">
          <span className="flex h-14 w-14 shrink-0 sm:h-16 sm:w-16 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-xl">
            {o.productImage ? <img src={o.productImage} alt="" className="h-full w-full object-cover" /> : <span className="text-gray-300">—</span>}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0 truncate font-bold">{o.productName}</span><span className="shrink-0"><StatusPill status={o.status} /></span></span>
            <span className="block text-[13px] text-muted mt-0.5">
              {o.reference} · {o.quantity} × {formatNaira(o.unitPrice)} = <strong className="text-brand-700">{formatNaira(o.total)}</strong>
              {tab === "buyer" ? ` · ${o.storeName}` : ` · ${o.buyerName}`}</span>
            <span className="block text-[12px] text-muted">Ordered {formatRelative(o.createdAt)}</span>
            {tab === "seller" && <span className="mt-0.5 block"><BuyerRatingLine rating={o.buyerRating} /></span>}
            {o.needsMyReview && <span className="mt-1.5 inline-block rounded-full bg-brand-100 px-2.5 py-1 text-[12px] font-bold text-brand-700">
              ★ Review the {tab === "seller" ? "buyer" : "seller"}</span>}
          </span>
        </Link>)}
    </div>
  </div>;
}
export default function Orders() { return <Suspense><OrdersInner /></Suspense>; }
