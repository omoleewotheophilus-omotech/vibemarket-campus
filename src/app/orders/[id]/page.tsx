"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, compressImage, inputCls, labelCls } from "@/lib/client";
import { formatNaira, ORDER_STATUS_LABELS } from "@/lib/types";
import { ReportButton, StatusPill } from "@/components/ui";
import MessageSellerButton from "@/components/MessageSellerButton";

const STEPS = [
  ["pending_acceptance", "Order placed"],
  ["accepted", "Seller accepted"],
  ["awaiting_payment", "Awaiting payment"],
  ["payment_proof_submitted", "Payment screenshot uploaded"],
  ["payment_confirmed", "Seller confirmed payment"],
  ["ready_or_dispatched", "Ready for collection / dispatched"],
  ["completed", "Completed"],
] as const;

function stepIndex(status: string): number {
  const map: Record<string, number> = { pending_acceptance: 0, accepted: 1, awaiting_payment: 2,
    payment_proof_submitted: 3, payment_confirmed: 4, ready_for_collection: 5, dispatched: 5, completed: 6 };
  return map[status] ?? 0;
}

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(5); const [reviewText, setReviewText] = useState("");

  const load = () => api(`/api/orders/${id}`).then((d) => { setData(d); setInstructions(d.order.paymentInstructions || ""); })
    .catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16 text-center"><h1 className="text-xl font-bold">Order not found</h1><p className="text-gray-600 mt-2">{error}</p></div>;
  if (!data) return <p className="py-16 text-center text-muted">Loading order…</p>;
  const o = data.order;
  const terminal = ["rejected", "cancelled", "disputed"].includes(o.status);
  const current = stepIndex(o.status);
  const timeFor = (status: string) => {
    if (status === "ready_or_dispatched")
      return o.statusHistory.find((h: any) => ["ready_for_collection", "dispatched"].includes(h.status))?.at;
    return o.statusHistory.filter((h: any) => h.status === status).pop()?.at;
  };

  async function act(body: any, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(true);
    try { await api(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify(body) }); await load(); }
    catch (e: any) { alert(e.message); }
    setBusy(false);
  }

  return <div className="mx-auto max-w-3xl px-4 py-7 space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">Order {o.reference}</h1>
        <p className="text-muted text-sm mt-0.5">{new Date(o.createdAt).toLocaleString("en-NG")} · {o.storeName}</p>
      </div>
      <StatusPill status={o.status} />
    </div>

    <div className="flex gap-4 rounded-lg border border-line bg-white p-5 shadow-card">
      <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-2xl">
        {o.productImage ? <img src={o.productImage} alt="" className="h-full w-full object-cover" /> : <span className="text-gray-300">—</span>}</span>
      <div className="min-w-0">
        <Link href={`/product/${o.productId}`} className="font-bold hover:text-brand-700">{o.productName}</Link>
        <p className="text-sm text-gray-600 mt-0.5">{o.quantity} × {formatNaira(o.unitPrice)} =
          <strong className="text-brand-700"> {formatNaira(o.total)}</strong></p>
        <p className="text-sm text-gray-600 mt-1">
          {o.fulfilment === "delivery" ? "Delivery" : "Campus collection"}
          {o.address ? ` — ${o.address}` : ""}</p>
        {o.message && <p className="text-sm text-gray-600 mt-1">“{o.message}”</p>}
        <p className="text-sm text-gray-600 mt-1">Buyer: {o.buyerName} · {o.buyerPhone}</p>
      </div>
    </div>

    {/* Tracking timeline */}
    <div className="rounded-lg border border-line bg-white p-5 sm:p-6 shadow-card">
      <h2 className="font-bold text-lg mb-4">Order tracking</h2>
      {terminal && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        This order is {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS].toLowerCase()}.
        {o.rejectionReason ? ` Reason: ${o.rejectionReason}` : ""}</p>}
      <ol className="relative ml-2 space-y-5 border-l-2 border-line pl-6">
        {STEPS.map(([key, label], i) => {
          const at = timeFor(key);
          const done = !terminal && i <= current;
          return <li key={key} className="relative">
            <span className={`absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 ${done ? "border-brand-600 bg-brand-600 text-white" : "border-gray-300 bg-white"}`}>
              {done && <span className="text-[9px] font-bold">✓</span>}</span>
            <p className={`font-semibold ${done ? "text-ink" : "text-muted"}`}>{label}
              {i === current && !terminal && o.status !== "completed" && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">Current</span>}</p>
            {at && <p className="text-[13px] text-muted">{new Date(at).toLocaleString("en-NG")}</p>}
          </li>;
        })}
      </ol>
    </div>

    <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
      VibeMarket records this order but does <strong>not</strong> process or guarantee payments.
      Pay the seller directly using the instructions/chat, then upload your payment screenshot here.
      A screenshot alone never marks an order paid — the seller confirms after checking their bank account.
    </p>

    {/* Payment instructions */}
    {(o.paymentInstructions || data.isSeller) && !terminal && <div className="rounded-lg border border-line bg-white p-5 shadow-card">
      <h2 className="font-bold">Payment instructions</h2>
      {data.isBuyer && (o.paymentInstructions
        ? <p className="mt-2 whitespace-pre-line text-gray-700">{o.paymentInstructions}</p>
        : <p className="mt-2 text-muted text-sm">The seller has not added payment instructions yet. You can also agree payment in chat.</p>)}
      {data.isSeller && <>
        <textarea className={inputCls + " mt-3"} rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)}
          placeholder="e.g. Transfer to GTBank 0123456789 — Your Name. Send screenshot after payment." />
        <button disabled={busy || !["accepted", "awaiting_payment"].includes(o.status)} className={btnGhost + " mt-3"}
          onClick={() => act({ paymentInstructions: instructions })}>Save payment instructions</button>
        {!["accepted", "awaiting_payment"].includes(o.status) && <p className="text-[13px] text-muted mt-2">Accept the order first to add payment instructions.</p>}
      </>}
    </div>}

    {/* Payment proof */}
    {!terminal && <div className="rounded-lg border border-line bg-white p-5 shadow-card">
      <h2 className="font-bold">Payment screenshot</h2>
      {o.proofRejectionNote && data.isBuyer && <p className="mt-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{o.proofRejectionNote}</p>}
      {o.paymentProof?.dataUrl
        ? <div className="mt-3">
            <img src={o.paymentProof.dataUrl} alt="Payment screenshot" className="max-h-96 rounded-lg border border-line" />
            <p className="text-[13px] text-muted mt-2">Uploaded {new Date(o.paymentProof.uploadedAt).toLocaleString("en-NG")} · visible only to you and {data.isBuyer ? "the seller" : "the buyer"}</p>
          </div>
        : <p className="mt-2 text-sm text-muted">No screenshot uploaded yet.</p>}
      {data.isBuyer && ["accepted", "awaiting_payment"].includes(o.status) && <label className={btnPrimary + " mt-4 cursor-pointer"}>
        Upload payment screenshot
        <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          setBusy(true);
          try {
            await api(`/api/orders/${id}/payment-proof`, { method: "POST",
              body: JSON.stringify({ imageDataUrl: await compressImage(f, 1100, 0.85) }) });
            await load();
          } catch (err: any) { alert(err.message); }
          setBusy(false); e.target.value = "";
        }} /></label>}
      {data.isSeller && o.status === "payment_proof_submitted" && <div className="mt-4 flex flex-wrap gap-2.5">
        <button disabled={busy} className={btnPrimary}
          onClick={() => act({ status: "payment_confirmed" }, "Confirm you have checked your bank account and received this payment?")}>
          ✓ I've seen/confirmed it in my bank</button>
        <button disabled={busy} className="rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => { const note = prompt("Tell the buyer what is wrong (they will re-upload):") || "";
            act({ status: "awaiting_payment", proofRejectionNote: note }); }}>
          Reject proof / ask to re-upload</button>
      </div>}
    </div>}

    {/* Actions */}
    <div className="flex flex-wrap gap-2.5">
      {data.isBuyer && <MessageSellerButton orderId={o.id} label="Message seller about this order" />}
      {data.isSeller && o.status === "pending_acceptance" && <>
        <button disabled={busy} className={btnPrimary} onClick={() => act({ status: "accepted", paymentInstructions: instructions || undefined })}>Accept order</button>
        <button disabled={busy} className="rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "rejected", rejectionReason: prompt("Reason for rejecting (shown to buyer):") || "" })}>Reject</button>
      </>}
      {data.isSeller && o.status === "accepted" && <>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "awaiting_payment" })}>Mark awaiting payment</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "ready_for_collection" })}>Ready for collection</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "dispatched" })}>Mark dispatched</button>
      </>}
      {data.isSeller && ["awaiting_payment", "payment_confirmed"].includes(o.status) && <>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "ready_for_collection" })}>Ready for collection</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "dispatched" })}>Mark dispatched</button>
      </>}
      {data.isBuyer && ["ready_for_collection", "dispatched", "payment_confirmed"].includes(o.status) &&
        <button disabled={busy} className={btnPrimary} onClick={() => act({ status: "completed" }, "Confirm you have received your order?")}>✓ Confirm receipt</button>}
      {data.isBuyer && ["pending_acceptance", "accepted", "awaiting_payment"].includes(o.status) &&
        <button disabled={busy} className="rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "cancelled" }, "Cancel this order?")}>Cancel order</button>}
      {data.isBuyer && ["accepted", "awaiting_payment", "payment_confirmed", "ready_for_collection", "dispatched"].includes(o.status) &&
        <button disabled={busy} className="rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "disputed" }, "Report a problem with this order? The seller will be notified.")}>Report a problem</button>}
      <ReportButton targetType="order" targetId={o.id} />
    </div>

    {data.isBuyer && o.status === "completed" && !data.hasReview && <form
      className="rounded-lg border border-line bg-white p-5 shadow-card space-y-3"
      onSubmit={async (e) => { e.preventDefault();
        try { await api(`/api/orders/${id}/review`, { method: "POST", body: JSON.stringify({ rating, text: reviewText }) }); load(); }
        catch (err: any) { alert(err.message); } }}>
      <h2 className="font-bold">Review this purchase</h2>
      <div className="text-3xl">{[1, 2, 3, 4, 5].map((n) =>
        <button type="button" key={n} aria-label={`${n} stars`} onClick={() => setRating(n)}
          className={n <= rating ? "text-amber-500" : "text-gray-300"}>★</button>)}</div>
      <textarea className={inputCls} rows={2} value={reviewText} onChange={(e) => setReviewText(e.target.value)}
        placeholder="How was the product and the seller?" />
      <button className={btnPrimary}>Submit review</button>
    </form>}
    {data.hasReview && <p className="text-sm text-muted">✓ You reviewed this order. Thanks!</p>}
  </div>;
}
