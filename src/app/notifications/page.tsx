"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, btnGhost } from "@/lib/client";
import { EmptyState } from "@/components/ui";
export default function Notifications() {
  const [items, setItems] = useState<any[] | null>(null);
  const load = () => api("/api/notifications").then((d) => setItems(d.notifications)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);
  return <div className="mx-auto max-w-2xl px-4 py-7">
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-bold">Notifications</h1>
      <button className={btnGhost} onClick={async () => { await api("/api/notifications/read", { method: "POST", body: "{}" }); load(); }}>Mark all read</button>
    </div>
    <div className="mt-5 space-y-3">
      {items === null ? <p className="py-10 text-center text-muted">Loading…</p>
      : items.length === 0 ? <EmptyState title="No notifications yet" text="Order updates and messages from buyers and sellers will appear here." />
      : items.map((n) => <Link key={n.id} href={n.link || "/notifications"}
          onClick={() => api("/api/notifications/read", { method: "POST", body: JSON.stringify({ id: n.id }) }).catch(() => {})}
          className={`block rounded-lg border p-4 shadow-card ${n.isRead ? "border-line bg-white" : "border-brand-200 bg-brand-50"}`}>
          <p className="font-bold">{n.title}</p>
          <p className="text-sm text-gray-600 mt-0.5">{n.message}</p>
          <p className="text-[12px] text-muted mt-1">{new Date(n.createdAt).toLocaleString("en-NG")}</p>
        </Link>)}
    </div>
  </div>;
}
