"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, inputCls } from "@/lib/client";
import { CATEGORIES } from "@/lib/types";
import { EmptyState, StoreCard } from "@/components/ui";

export default function Stores() {
  const [stores, setStores] = useState<any[] | null>(null);
  const [search, setSearch] = useState(""); const [category, setCategory] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (category) qs.set("category", category);
      api(`/api/stores?${qs}`).then((d) => setStores(d.stores)).catch(() => setStores([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, category]);
  return <div className="mx-auto max-w-site px-4 py-7">
    <h1 className="text-2xl sm:text-3xl font-bold">Discover Sellers</h1>
    <p className="text-gray-600 mt-1">Student storefronts across Lagos campuses.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 max-w-2xl">
      <input className={inputCls} placeholder="Search stores…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
    <div className="mt-6">
      {stores === null ? <p className="py-10 text-center text-muted">Loading stores…</p>
        : stores.length === 0 ? <EmptyState title="No stores found"
            text="No storefronts match yet. Student sellers can open a store in minutes — listings publish immediately."
            action={<Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Open your storefront</Link>} />
        : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{stores.map((s) => <StoreCard key={s.id} s={s} />)}</div>}
    </div>
  </div>;
}
