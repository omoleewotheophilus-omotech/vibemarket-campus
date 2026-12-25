"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, compressImage, inputCls, labelCls } from "@/lib/client";
import { BUYER_REVIEW_TAGS, formatNaira, ORDER_STATUS_LABELS } from "@/lib/types";
import { BuyerRatingLine, ReliabilityLine, ReportButton, Stars, StatusPill } from "@/components/ui";
import MessageSellerButton from "@/components/MessageSellerButton";
import { formatFull, formatRelative } from "@/lib/time";

const STEPS_PREPAY = [
  ["pending_acceptance", "Order placed"],
  ["accepted", "Seller accepted"],
  ["awaiting_payment", "Awaiting payment"],
  ["payment_proof_submitted", "Payment screenshot uploaded"],
  ["payment_confirmed", "Seller confirmed payment"],
  ["ready_or_dispatched", "Ready for collection / dispatched"],
  ["completed", "Completed"],
] as const;
const STEPS_POD = [
  ["pending_acceptance", "Order placed — pay on delivery"],
  ["accepted", "Seller accepted (+ delivery fee)"],
  ["meetup_agreed", "Meetup place & time agreed"],
  ["meetup_confirmed", "Both confirmed the meetup"],
  ["completed", "Inspected, paid & completed"],
] as const;

function stepIndex(status: string, pod: boolean): number {
  if (pod) {
    const map: Record<string, number> = { pending_acceptance: 0, accepted: 1, meetup_confirmed: 3, completed: 4 };
    return map[status] ?? 0;
  }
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
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [editingReview, setEditingReview] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [meetupPlace, setMeetupPlace] = useState(""); const [meetupTime, setMeetupTime] = useState("");
  const [handoverInput, setHandoverInput] = useState("");

  const load = () => api(`/api/orders/${id}`).then((d) => { setData(d); setInstructions(d.order.paymentInstructions || "");
      if (d.myReview) { setRating(d.myReview.rating); setReviewText(d.myReview.text || "");
        setReviewTags(d.myReview.tags || []); } })
    .catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  if (error) return <div className="mx-auto max-w-2xl px-4 py-16 text-center"><h1 className="text-xl font-bold">Order not found</h1><p className="text-gray-600 mt-2">{error}</p></div>;
  if (!data) return <p className="py-16 text-center text-muted">Loading order…</p>;
  const o = data.order;
  const pod = o.paymentMethod === "pay_on_delivery";
  const STEPS = pod ? STEPS_POD : STEPS_PREPAY;
  const terminal = ["rejected", "cancelled", "disputed"].includes(o.status);
  const current = pod && o.status === "accepted" && o.meetup ? 2 : stepIndex(o.status, pod);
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
  async function meetupAct(body: any, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(true);
    try { await api(`/api/orders/${id}/meetup`, { method: "POST", body: JSON.stringify(body) }); await load(); }
    catch (e: any) { alert(e.message); }
    setBusy(false);
  }

  return <div className="mx-auto max-w-3xl px-4 py-7 space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="vm-wrap text-[22px] font-bold sm:text-2xl">Order {o.reference}</h1>
        <p className="text-muted text-sm mt-0.5">Ordered {formatRelative(o.createdAt)} · {o.storeName}</p>
      </div>
      <StatusPill status={o.status} />
    </div>

    <div className="flex gap-3 rounded-lg sm:gap-4 border border-line bg-white p-4 shadow-card sm:p-5">
      <span className="flex h-16 w-16 shrink-0 sm:h-20 sm:w-20 items-center justify-center overflow-hidden rounded-lg bg-brand-50 text-2xl">
        {o.productImage ? <img src={o.productImage} alt="" className="h-full w-full object-cover" /> : <span className="text-gray-300">—</span>}</span>
      <div className="min-w-0">
        <Link href={`/product/${o.productId}`} className="vm-wrap font-bold hover:text-brand-700">{o.productName}</Link>
        <p className="text-sm text-gray-600 mt-0.5">{o.quantity} × {formatNaira(o.unitPrice)}
          {pod && o.deliveryFee !== undefined && <> + delivery fee {formatNaira(o.deliveryFee || 0)}</>}
          {" = "}<strong className="text-brand-700">{formatNaira(o.total)}</strong>
          {pod && o.deliveryFee === undefined && <span className="text-muted"> + delivery fee (seller sets it when accepting)</span>}</p>
        <p className="mt-1"><span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${pod ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
          {pod ? "Pay on delivery — inspect first" : "Pay seller before delivery"}</span></p>
        <ReliabilityLine r={data.isBuyer ? o.sellerReliability : o.buyerReliability}
          label={data.isBuyer ? "Seller completed orders" : "Buyer completed orders"} />
        {data.isSeller && <p className="mt-0.5"><BuyerRatingLine rating={o.buyerRating} />
          {o.buyerReliability?.noShows > 0 && <span className="ml-2 text-[13px] font-medium text-amber-800">
            {o.buyerReliability.noShows} no-show{o.buyerReliability.noShows === 1 ? "" : "s"} reported</span>}</p>}
        <p className="text-sm text-gray-600 mt-1">
          {o.fulfilment === "delivery" ? "Delivery" : "Campus collection"}
          {o.address ? ` — ${o.address}` : ""}</p>
        {o.message && <p className="text-sm text-gray-600 mt-1">“{o.message}”</p>}
        <p className="text-sm text-gray-600 mt-1">Buyer: {o.buyerName} · {o.buyerPhone}</p>
      </div>
    </div>

    {/* Tracking timeline */}
    <div className="rounded-lg border border-line bg-white p-4 sm:p-6 shadow-card">
      <h2 className="font-bold text-lg mb-4">Order tracking</h2>
      {terminal && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        This order is {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS].toLowerCase()}.
        {o.rejectionReason ? ` Reason: ${o.rejectionReason}` : ""}
        {o.cancellationReason ? ` Reason: ${o.cancellationReason}` : ""}
        {o.disputeReason ? ` ${o.disputeReason}` : ""}</p>}
      <ol className="relative ml-2 space-y-5 border-l-2 border-line pl-6">
        {STEPS.map(([key, label], i) => {
          const at = timeFor(key);
          const done = !terminal && i <= current;
          return <li key={key} className="relative">
            <span className={`absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 ${done ? "border-brand-600 bg-brand-600 text-white" : "border-gray-300 bg-white"}`}>
              {done && <span className="text-[9px] font-bold">✓</span>}</span>
            <p className={`font-semibold ${done ? "text-ink" : "text-muted"}`}>{label}
              {i === current && !terminal && o.status !== "completed" && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">Current</span>}</p>
            {at && <p className="text-[13px] text-muted">{formatRelative(at)}</p>}
          </li>;
        })}
      </ol>
    </div>

    {pod ? <p className="rounded-lg bg-green-50 px-4 py-3 text-[13px] text-green-900">
      <strong>Pay on delivery:</strong> meet in a <strong>public place on campus</strong>, inspect the product first,
      and only then pay the seller directly (cash or transfer). Never pay in advance.
      Give the seller your 4-digit handover code only after you have the product and have paid.
    </p> : <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
      VibeMarket records this order but does <strong>not</strong> process or guarantee payments.
      Pay the seller directly using the instructions/chat, then upload your payment screenshot here.
      A screenshot alone never marks an order paid — the seller confirms after checking their bank account.
    </p>}

    {/* Payment instructions */}
    {!pod && (o.paymentInstructions || data.isSeller) && !terminal && <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
      <h2 className="font-bold">Payment instructions</h2>
      {data.isBuyer && (o.paymentInstructions
        ? <p className="vm-wrap mt-2 whitespace-pre-line text-gray-700">{o.paymentInstructions}</p>
        : <p className="mt-2 text-muted text-sm">The seller has not added payment instructions yet. You can also agree payment in chat.</p>)}
      {data.isSeller && <>
        <textarea className={inputCls + " mt-3 h-auto py-2.5"} rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)}
          placeholder="e.g. Transfer to GTBank 0123456789 — Your Name. Send screenshot after payment." />
        <button disabled={busy || !["accepted", "awaiting_payment"].includes(o.status)} className={btnGhost + " mt-3"}
          onClick={() => act({ paymentInstructions: instructions })}>Save payment instructions</button>
        {!["accepted", "awaiting_payment"].includes(o.status) && <p className="text-[13px] text-muted mt-2">Accept the order first to add payment instructions.</p>}
      </>}
    </div>}

    {/* Payment proof */}
    {!pod && !terminal && <div className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
      <h2 className="font-bold">Payment screenshot</h2>
      {o.proofRejectionNote && data.isBuyer && <p className="mt-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{o.proofRejectionNote}</p>}
      {o.paymentProof?.dataUrl
        ? <div className="mt-3">
            <img src={o.paymentProof.dataUrl} alt="Payment screenshot" className="max-h-96 w-full max-w-full rounded-lg border border-line object-contain" />
            <p className="text-[13px] text-muted mt-2">Uploaded {formatRelative(o.paymentProof.uploadedAt)} · visible only to you and {data.isBuyer ? "the seller" : "the buyer"}</p>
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
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => { const note = prompt("Tell the buyer what is wrong (they will re-upload):") || "";
            act({ status: "awaiting_payment", proofRejectionNote: note }); }}>
          Reject proof / ask to re-upload</button>
      </div>}
    </div>}

    {/* Pay on delivery: meetup agreement + handover */}
    {pod && !terminal && o.status !== "completed" && <div className="rounded-lg border border-brand-100 bg-white p-4 shadow-card sm:p-5 space-y-4">
      <h2 className="font-bold text-lg">Meetup &amp; pay on delivery</h2>
      {o.status === "pending_acceptance" && <p className="text-sm text-gray-600">
        {data.isSeller
          ? "Accept the order below and set your delivery fee (0 for a free campus meetup). You can propose a meetup place and time at the same time."
          : "Waiting for the seller to accept and set the delivery fee. Then you will agree a public campus meetup, inspect the product, and pay there."}
      </p>}
      {o.meetup && <div className="rounded-lg bg-brand-50 px-4 py-3 text-sm">
        <p><strong>Meetup:</strong> {o.meetup.place}</p>
        <p><strong>Time:</strong> {formatFull(o.meetup.time)} (Lagos time)</p>
        <p className="mt-1 text-gray-600">
          Buyer {o.meetup.buyerConfirmed ? "✓ confirmed" : "— not confirmed yet"} ·
          Seller {o.meetup.sellerConfirmed ? "✓ confirmed" : "— not confirmed yet"}</p>
        <p className="mt-1"><strong>Total to pay at meetup:</strong> {formatNaira(o.total)}
          <span className="text-muted"> (product {formatNaira(o.unitPrice * o.quantity)} + delivery {formatNaira(o.deliveryFee || 0)})</span></p>
      </div>}
      {o.status === "accepted" && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={labelCls}>{o.meetup ? "Suggest a different place" : "Meetup place (public, on campus)"}</label>
            <input className={inputCls} value={meetupPlace} onChange={(e) => setMeetupPlace(e.target.value)}
              placeholder="e.g. LASUSTECH main gate, by security post" /></div>
          <div><label className={labelCls}>Date &amp; time</label>
            <input type="datetime-local" className={inputCls} value={meetupTime} onChange={(e) => setMeetupTime(e.target.value)} /></div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button disabled={busy || !meetupPlace || !meetupTime} className={btnGhost}
            onClick={() => meetupAct({ action: "propose", place: meetupPlace, time: new Date(meetupTime).toISOString() })}>
            {o.meetup ? "Propose this change" : "Propose meetup"}</button>
          {o.meetup && !((data.isSeller && o.meetup.sellerConfirmed) || (data.isBuyer && o.meetup.buyerConfirmed)) &&
            <button disabled={busy} className={btnPrimary}
              onClick={() => meetupAct({ action: "confirm" }, "Confirm you will be at this meetup? Both sides confirming locks it in.")}>
              ✓ Confirm meetup — I will be there</button>}
          {o.meetup && ((data.isSeller && o.meetup.sellerConfirmed) || (data.isBuyer && o.meetup.buyerConfirmed)) &&
            !(o.meetup.buyerConfirmed && o.meetup.sellerConfirmed) &&
            <p className="self-center text-sm font-medium text-brand-700">✓ You confirmed. Waiting for the {data.isSeller ? "buyer" : "seller"} to confirm.</p>}
        </div>
      </>}
      {o.status === "meetup_confirmed" && data.isBuyer && <div className="space-y-3">
        <div className="rounded-lg border-2 border-dashed border-brand-300 bg-brand-50 px-4 py-4 text-center">
          <p className="text-sm font-semibold text-gray-600">Your handover code — only give it to the seller after you inspect and pay</p>
          <p className="mt-1 text-4xl font-extrabold tracking-[0.3em] text-brand-700">{o.handoverCode || "····"}</p>
          <button disabled={busy} className="mt-1 inline-flex min-h-[44px] items-center px-2 text-[13px] font-semibold text-brand-700 hover:underline"
            onClick={() => meetupAct({ action: "regenerate_code" }, "Generate a new code? The old code will stop working.")}>
            Regenerate code</button>
        </div>
        {!o.buyerReceiptConfirmed
          ? <button disabled={busy} className={btnPrimary + " w-full py-3"}
              onClick={() => meetupAct({ action: "confirm_receipt" }, "Confirm you inspected the product, paid the seller, and received your order?")}>
              ✓ I inspected, paid &amp; received my order</button>
          : <p className="text-sm font-medium text-green-700">✓ You confirmed receipt. {o.sellerHandoverConfirmed ? "" : "Waiting for the seller to enter your handover code."}</p>}
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => { const reason = prompt("What is wrong with the product? (You have not paid — do not pay.)");
            if (reason) meetupAct({ action: "report_not_as_described", reason }); }}>
          Product not as described — I will not pay</button>
      </div>}
      {o.status === "meetup_confirmed" && data.isSeller && <div className="space-y-3">
        <p className="text-sm text-gray-600">At the meetup: let the buyer inspect, collect payment of <strong>{formatNaira(o.total)}</strong>,
          then ask for their 4-digit handover code and enter it here to complete the order.</p>
        {!o.sellerHandoverConfirmed ? <div className="flex flex-wrap items-end gap-2.5">
          <div><label className={labelCls}>Buyer's handover code</label>
            <input className={inputCls + " w-36 text-center text-xl font-bold tracking-[0.3em]"} inputMode="numeric"
              maxLength={4} value={handoverInput} onChange={(e) => setHandoverInput(e.target.value.replace(/\D/g, ""))}
              placeholder="0000" /></div>
          <button disabled={busy || handoverInput.length !== 4} className={btnPrimary}
            onClick={async () => { setBusy(true);
              try { await api(`/api/orders/${id}/handover`, { method: "POST", body: JSON.stringify({ code: handoverInput }) });
                setHandoverInput(""); await load(); }
              catch (e: any) { alert(e.message); }
              setBusy(false); }}>
            Complete handover</button>
        </div> : <p className="text-sm font-medium text-green-700">✓ Handover code confirmed. {o.buyerReceiptConfirmed ? "" : "Waiting for the buyer to confirm receipt."}</p>}
      </div>}
      {["accepted", "meetup_confirmed"].includes(o.status) && <div className="flex flex-wrap gap-2.5 border-t border-line pt-4">
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => { const reason = prompt(o.status === "meetup_confirmed"
              ? "Both sides confirmed this meetup. Why are you cancelling? (required, shown to the other side)"
              : "Why are you cancelling this order?");
            if (reason !== null) meetupAct({ action: "cancel", reason }); }}>
          Cancel order</button>
        {o.status === "meetup_confirmed" && <button disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => meetupAct({ action: "report_no_show", reason: prompt("What happened? (optional)") || "" },
            `Report that the ${data.isSeller ? "buyer" : "seller"} did not show up? Admin will review and it affects their reliability record.`)}>
          Report {data.isSeller ? "buyer" : "seller"} no-show</button>}
      </div>}
    </div>}

    {/* Actions */}
    <div className="flex flex-wrap gap-2.5">
      {data.isBuyer && <MessageSellerButton orderId={o.id} label="Message seller about this order" />}
      {data.isSeller && o.status === "pending_acceptance" && pod && <div className="w-full space-y-3 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className={labelCls}>Delivery fee (₦, 0 = free meetup)</label>
            <input type="number" inputMode="numeric" min="0" className={inputCls} value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} /></div>
          <div><label className={labelCls}>Meetup place (optional now)</label>
            <input className={inputCls} value={meetupPlace} onChange={(e) => setMeetupPlace(e.target.value)} placeholder="e.g. Main gate" /></div>
          <div><label className={labelCls}>Meetup date &amp; time</label>
            <input type="datetime-local" className={inputCls} value={meetupTime} onChange={(e) => setMeetupTime(e.target.value)} /></div>
        </div>
        <p className="text-sm text-gray-600">Buyer pays <strong>{formatNaira(o.unitPrice * o.quantity + (Number(deliveryFee) || 0))}</strong> at the meetup after inspecting.</p>
        <div className="flex flex-wrap gap-2.5">
          <button disabled={busy} className={btnPrimary}
            onClick={() => act({ status: "accepted", deliveryFee: Number(deliveryFee) || 0,
              ...(meetupPlace && meetupTime ? { meetupPlace, meetupTime: new Date(meetupTime).toISOString() } : {}) })}>
            Accept order (pay on delivery)</button>
          <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
            onClick={() => act({ status: "rejected", rejectionReason: prompt("Reason for rejecting (shown to buyer):") || "" })}>Reject</button>
        </div>
      </div>}
      {data.isSeller && o.status === "pending_acceptance" && !pod && <>
        <button disabled={busy} className={btnPrimary} onClick={() => act({ status: "accepted", paymentInstructions: instructions || undefined })}>Accept order</button>
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "rejected", rejectionReason: prompt("Reason for rejecting (shown to buyer):") || "" })}>Reject</button>
      </>}
      {!pod && data.isSeller && o.status === "accepted" && <>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "awaiting_payment" })}>Mark awaiting payment</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "ready_for_collection" })}>Ready for collection</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "dispatched" })}>Mark dispatched</button>
      </>}
      {!pod && data.isSeller && ["awaiting_payment", "payment_confirmed"].includes(o.status) && <>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "ready_for_collection" })}>Ready for collection</button>
        <button disabled={busy} className={btnGhost} onClick={() => act({ status: "dispatched" })}>Mark dispatched</button>
      </>}
      {!pod && data.isBuyer && ["ready_for_collection", "dispatched", "payment_confirmed"].includes(o.status) &&
        <button disabled={busy} className={btnPrimary} onClick={() => act({ status: "completed" }, "Confirm you have received your order?")}>✓ Confirm receipt</button>}
      {data.isBuyer && (o.status === "pending_acceptance" || (!pod && ["accepted", "awaiting_payment"].includes(o.status))) &&
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "cancelled" }, "Cancel this order?")}>Cancel order</button>}
      {!pod && data.isBuyer && ["accepted", "awaiting_payment", "payment_confirmed", "ready_for_collection", "dispatched"].includes(o.status) &&
        <button disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-red-200 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-50"
          onClick={() => act({ status: "disputed" }, "Report a problem with this order? The seller will be notified.")}>Report a problem</button>}
      <ReportButton targetType="order" targetId={o.id} />
    </div>

    {/* Two-way blind reviews after completion */}
    {o.status === "completed" && (() => {
      const rs = data.reviewState || {};
      const mine = data.myReview;
      const theirs = data.counterpartReview;
      const endpoint = data.isBuyer ? `/api/orders/${id}/review` : `/api/orders/${id}/buyer-review`;
      const showForm = !mine || editingReview;
      return <section className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-5 space-y-4">
        <h2 className="font-bold text-lg">{data.isBuyer ? "Review the seller" : "Review the buyer"}</h2>
        {!rs.revealed && <p className="rounded-lg bg-brand-50 px-4 py-3 text-[13px] text-gray-700">
          Reviews are <strong>blind</strong>: neither side sees the other&apos;s review until
          <strong> both</strong> of you submit, or 7 days after completion
          {rs.revealAt ? <> (<strong>{formatFull(rs.revealAt)}</strong> Lagos time)</> : ""}.
          This keeps reviews honest — no revenge reviews.
          {mine && !editingReview && <> You can still edit yours until they are revealed.</>}
        </p>}
        {mine && !editingReview && <div className="space-y-1.5">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">Your review
            <Stars rating={mine.rating} /><strong>{mine.rating}/5</strong>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${rs.revealed ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>
              {rs.revealed ? "Revealed" : "Hidden for now"}</span></p>
          {mine.tags?.length > 0 && <p className="flex flex-wrap gap-1.5">{mine.tags.map((t: string) =>
            <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700">{t}</span>)}</p>}
          {mine.text && <p className="vm-wrap text-gray-700">“{mine.text}”</p>}
          {!rs.revealed && <button className={btnGhost} onClick={() => setEditingReview(true)}>Edit my review</button>}
        </div>}
        {showForm && <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true);
            try { await api(endpoint, { method: mine ? "PATCH" : "POST",
                body: JSON.stringify({ rating, text: reviewText, tags: reviewTags }) });
              setEditingReview(false); await load(); }
            catch (err: any) { alert(err.message); }
            setBusy(false); }}>
          <div className="text-3xl">{[1, 2, 3, 4, 5].map((n) =>
            <button type="button" key={n} aria-label={`${n} stars`} onClick={() => setRating(n)}
              className={`inline-flex h-11 w-11 items-center justify-center ${n <= rating ? "text-amber-500" : "text-gray-300"}`}>★</button>)}</div>
          {data.isSeller && <div>
            <p className={labelCls}>How was this buyer? (optional)</p>
            <div className="flex flex-wrap gap-2">{BUYER_REVIEW_TAGS.map((t) => {
              const on = reviewTags.includes(t);
              return <button type="button" key={t} aria-pressed={on}
                onClick={() => setReviewTags(on ? reviewTags.filter((x) => x !== t) : [...reviewTags, t].slice(0, 4))}
                className={`inline-flex min-h-[44px] items-center rounded-full border px-3.5 py-2 text-sm font-medium ${on ? "border-brand-600 bg-brand-600 text-white" : "border-gray-300 bg-white text-gray-700"}`}>{t}</button>;
            })}</div></div>}
          <textarea className={inputCls + " h-auto py-2.5"} rows={2} value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder={data.isBuyer ? "How was the product and the seller?" : "Did the buyer show up on time and pay as agreed? (optional)"} />
          <div className="flex flex-wrap gap-2.5">
            <button disabled={busy} className={btnPrimary}>{mine ? "Save changes" : "Submit review"}</button>
            {editingReview && <button type="button" className={btnGhost} onClick={() => setEditingReview(false)}>Cancel</button>}
          </div>
        </form>}
        {rs.revealed && theirs && <div className="border-t border-line pt-4 space-y-1.5">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {data.isBuyer ? "Seller's review of you" : "Buyer's review of your store"}
            <Stars rating={theirs.rating} /><strong>{theirs.rating}/5</strong></p>
          {theirs.tags?.length > 0 && <p className="flex flex-wrap gap-1.5">{theirs.tags.map((t: string) =>
            <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700">{t}</span>)}</p>}
          {theirs.text && <p className="vm-wrap text-gray-700">“{theirs.text}”</p>}
          <p className="text-[12px] text-muted">{formatRelative(theirs.createdAt)}</p>
        </div>}
        {rs.revealed && !theirs && <p className="border-t border-line pt-4 text-sm text-muted">
          The {data.isBuyer ? "seller" : "buyer"} did not leave a review for this order.</p>}
      </section>;
    })()}
  </div>;
}
