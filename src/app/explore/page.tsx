"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client";
import { CATEGORIES } from "@/lib/types";
import { EmptyState, ProductCard, productGrid } from "@/components/ui";
import { CATEGORY_CONTENT } from "@/lib/content";
import { FaqList } from "@/components/content";

function ExploreInner() {
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get("search") || "");
  const [category, setCategory] = useState(params.get("category") || "");
  const [campus, setCampus] = useState(params.get("campus") || "");
  const [min, setMin] = useState(""); const [max, setMax] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState(params.get("sort") || "newest");
  const [products, setProducts] = useState<any[] | null>(null);
  const [campuses, setCampuses] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => { api("/api/bootstrap").then((d) => setCampuses(d.campuses)).catch(() => {}); }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (category) qs.set("category", category);
      if (campus) qs.set("campus", campus);
      if (min) qs.set("min", min);
      if (max) qs.set("max", max);
      if (availableOnly) qs.set("available", "1");
      qs.set("sort", sort);
      api(`/api/products?${qs}`).then((d) => { setProducts(d.products); setError(""); })
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [search, category, campus, min, max, availableOnly, sort]);

  const filterCls = "h-11 min-w-0 rounded-md border border-[#c5c6c9] bg-white px-3 text-base sm:text-sm font-medium text-ink outline-none transition hover:border-ink focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
  return <div className="mx-auto max-w-site px-4 py-6 sm:py-8 lg:px-8">
    <h1 className="vm-wrap text-[24px] font-bold leading-tight text-ink sm:text-[26px]">{category || "Explore the marketplace"}</h1>
    <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-muted">
      {CATEGORY_CONTENT[category]?.intro ||
        "Real listings from student sellers across Lagos campuses, priced in ₦. Order in the app, meet the seller on campus, inspect the item, then pay on delivery."}
    </p>

    <div className="mt-6 grid grid-cols-2 items-center gap-2.5 sm:flex sm:flex-wrap">
      <div className="relative col-span-2 min-w-0 flex-1 sm:col-span-1 sm:min-w-[220px] sm:max-w-sm">
        <svg className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-4.35-4.35" /></svg>
        <input className={filterCls + " w-full pl-9"} placeholder="Search product or store…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
      </div>
      <select className={filterCls + " w-full sm:w-[210px]"} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
        <option value="">All categories</option>
        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <select className={filterCls + " w-full sm:w-[210px]"} value={campus} onChange={(e) => setCampus(e.target.value)} aria-label="Campus">
        <option value="">All campuses</option>
        {campuses.map((c) => <option key={c.id} value={c.id}>{c.shortName} — {c.city}</option>)}
      </select>
      <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
        <input className={filterCls + " w-full flex-1 sm:w-[110px] sm:flex-none"} type="number" inputMode="numeric" min="0" placeholder="Min ₦" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minimum price" />
        <span className="text-muted">–</span>
        <input className={filterCls + " w-full flex-1 sm:w-[110px] sm:flex-none"} type="number" inputMode="numeric" min="0" placeholder="Max ₦" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum price" />
      </div>
      <label className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-[#c5c6c9] bg-white px-3 text-sm font-medium text-ink transition hover:border-ink">
        <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="h-5 w-5 shrink-0 accent-brand-600" />
        Available only
      </label>
      <div className="flex items-center gap-2 sm:ml-auto">
        <label htmlFor="sort" className="hidden whitespace-nowrap text-sm text-muted sm:block">Sort by</label>
        <select id="sort" className={filterCls + " w-full sm:w-[170px]"} aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest first</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="popular">Most popular</option>
        </select>
      </div>
    </div>

    {products !== null && !error && <p className="mt-5 text-sm text-muted">{products.length} result{products.length === 1 ? "" : "s"}{search ? <> for “<span className="font-semibold text-ink">{search}</span>”</> : ""}</p>}

    <div className="mt-4">
      {error ? <EmptyState title="Could not load products" text={error} />
        : products === null ? <p className="py-16 text-center text-muted">Loading listings…</p>
        : products.length === 0 ? <EmptyState title="Nothing matches — yet"
            text="No listings match your search right now. Try a different search, or be the first to sell it on campus."
            action={<Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">Start selling</Link>} />
        : <div className={productGrid}>{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </div>

    {CATEGORY_CONTENT[category] && (
      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink">{category} questions</h2>
        <div className="mt-4"><FaqList faqs={CATEGORY_CONTENT[category].faqs} /></div>
        <p className="mt-3 text-sm text-muted">
          Selling {category.toLowerCase()} on campus?{" "}
          <Link href="/sell-on-vibemarket" className="inline-flex min-h-[40px] items-center font-semibold text-brand-700 hover:underline">Read the seller guide →</Link>
        </p>
      </section>
    )}
  </div>;
}
export default function Explore() { return <Suspense><ExploreInner /></Suspense>; }
