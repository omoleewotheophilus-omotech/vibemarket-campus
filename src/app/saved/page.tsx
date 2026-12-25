"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { EmptyState, ProductCard, productGrid } from "@/components/ui";
export default function Saved() {
  const [products, setProducts] = useState<any[] | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  useEffect(() => { api("/api/me/saved").then((d) => setProducts(d.products))
    .catch((e) => { if (/log in/i.test(e.message)) setNeedLogin(true); setProducts([]); }); }, []);
  return <div className="mx-auto max-w-site px-4 py-7">
    <h1 className="text-2xl sm:text-3xl font-bold">Saved Products</h1>
    <div className="mt-6">
      {products === null ? <p className="py-10 text-center text-muted">Loading…</p>
      : needLogin ? <EmptyState title="Log in to see saved products" text="Save products you like and find them here anytime."
          action={<Link href="/login?next=/saved" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Log in</Link>} />
      : products.length === 0 ? <EmptyState title="No saved products yet" text="Tap Save on any product and it will wait for you here."
          action={<Link href="/explore" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white">Explore products</Link>} />
      : <div className={productGrid}>{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </div>
  </div>;
}
