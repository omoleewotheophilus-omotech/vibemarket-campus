"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
export default function MessageSellerButton({ storeId, productId, orderId, label = "Message seller", className = "" }:
  { storeId?: string; productId?: string; orderId?: string; label?: string; className?: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  return <button disabled={busy} className={className || "inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md border border-brand-600 bg-white px-4 py-2.5 font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50 sm:flex-none sm:px-5"}
    onClick={async () => {
      setBusy(true);
      try {
        const d = await api("/api/conversations", { method: "POST", body: JSON.stringify({ storeId, productId, orderId }) });
        router.push(`/messages/${d.conversation.id}`);
      } catch (e: any) {
        if (/log in/i.test(e.message)) router.push("/login");
        else alert(e.message);
        setBusy(false);
      }
    }}>{busy ? "Opening chat…" : label}</button>;
}
