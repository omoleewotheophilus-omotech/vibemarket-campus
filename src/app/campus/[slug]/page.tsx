import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readDB } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { abs } from "@/lib/seo";
import { breadcrumbJsonLd, campusBySlug, campusFaqs, faqJsonLd } from "@/lib/content";
import { publicSellerResponse, reliability, reviewSummary, visibleReviews } from "@/lib/trust";
import { Breadcrumbs, FaqList, pageWrap, h1Cls, h2Cls, leadCls } from "@/components/content";
import { EmptyState, ProductCard, StoreCard, productGrid } from "@/components/ui";
import { isFoundingStore } from "@/lib/growth";
import JsonLd from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const campus = campusBySlug(slug);
  if (!campus) return { title: "Campus not found" };
  const title = `Buy and Sell on ${campus.shortName} Campus — ${campus.name}`;
  const description = `Shop student sellers at ${campus.name} (${campus.shortName}), ${campus.city}, on VibeMarket. Fashion, phones, food, books and services priced in ₦, with in-app chat, orders, and pay on delivery.`;
  return {
    title, description,
    alternates: { canonical: `/campus/${campus.id}` },
    openGraph: { title: `${title} · VibeMarket`, description, type: "website", url: abs(`/campus/${campus.id}`) },
  };
}

export default async function CampusPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const campus = campusBySlug(slug);
  if (!campus) notFound();
  const db = await readDB();

  const enrich = (p: (typeof db.products)[number]) => {
    const store = db.stores.find((s) => s.id === p.storeId);
    const summary = store ? reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))) : null;
    return { ...p, storeName: store?.name || "Store", storeSlug: store?.slug || "",
      storeLogoUrl: store?.logoUrl || "", storeVerified: !!store?.verified,
      storeFounding: store ? isFoundingStore(db, store) : false, storeFeatured: !!store?.featured,
      storeRating: summary?.rating ?? null, storeReviewCount: summary?.total ?? 0,
      storeReliability: store ? reliability(db, store.ownerId) : null };
  };
  const products = db.products
    .filter((p) => p.campusId === campus.id && p.isAvailable)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 24).map(enrich);
  const stores = db.stores
    .filter((s) => s.campusId === campus.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12)
    .map((s) => { const summary = reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === s.id)));
      return { ...s, founding: isFoundingStore(db, s), featured: !!s.featured,
        rating: summary.rating, reviewCount: summary.total, reliability: reliability(db, s.ownerId),
        response: publicSellerResponse(db, s),
        productCount: db.products.filter((p) => p.storeId === s.id && p.isAvailable).length }; });
  const featuredStores = stores.filter((s) => s.featured);
  const featuredIds = new Set(featuredStores.map((s) => s.id));
  const featuredProducts = products.filter((p) => featuredIds.has(p.storeId));
  const faqs = campusFaqs(campus);
  const sellCta = (
    <Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">
      Open your free storefront
    </Link>
  );

  return (
    <div className={pageWrap}>
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "ItemList",
          name: `Listings on ${campus.shortName} campus — VibeMarket`,
          numberOfItems: products.length,
          itemListElement: products.map((p, i) => ({
            "@type": "ListItem", position: i + 1, name: p.name,
            url: abs(`/product/${p.id}`),
          })),
        },
        breadcrumbJsonLd([
          { name: "Home", path: "/" }, { name: "Campuses", path: "/campus" },
          { name: campus.shortName, path: `/campus/${campus.id}` },
        ]),
        faqJsonLd(faqs),
      ]} />
      <Breadcrumbs items={[
        { name: "Home", href: "/" }, { name: "Campuses", href: "/campus" }, { name: campus.shortName },
      ]} />
      <h1 className={h1Cls}>Buy and sell on {campus.shortName} campus</h1>
      <p className={leadCls}>
        VibeMarket is the student marketplace for {campus.name} ({campus.shortName}) in{" "}
        {campus.city}. Students open free storefronts and list fashion, phones, food, books,
        beauty products, gadgets, and services priced in ₦. Buyers chat and order in the app,
        meet the seller in a public place on campus, inspect the item, and pay on delivery.
      </p>
      <p className="mt-4 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Link key={c} href={`/explore?category=${encodeURIComponent(c)}&campus=${campus.id}`}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#c5c6c9] bg-white px-3.5 py-1.5 text-sm font-medium text-[#404145] transition hover:border-brand-600 hover:text-brand-700">
            {c}
          </Link>
        ))}
      </p>

      {(featuredStores.length > 0 || featuredProducts.length > 0) && (
        <section className="mt-10">
          <h2 className={h2Cls}>Featured at {campus.shortName}</h2>
          {featuredProducts.length > 0 && (
            <div className={`mt-4 ${productGrid}`}>{featuredProducts.map((p) => <ProductCard key={p.id} p={p} />)}</div>)}
          {featuredStores.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {featuredStores.map((s) => <StoreCard key={s.id} s={s} />)}</div>)}
        </section>
      )}

      <section className="mt-10">
        <h2 className={h2Cls}>Latest listings at {campus.shortName}</h2>
        <div className="mt-4">
          {products.length
            ? <div className={productGrid}>{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            : <EmptyState
                title={`No listings at ${campus.shortName} yet`}
                text={`VibeMarket is new at ${campus.name}. If you sell on this campus, your store can be the first students find here — listings publish immediately and opening a store is free.`}
                action={sellCta} />}
        </div>
        {products.length > 0 && (
          <p className="mt-4">
            <Link href={`/explore?campus=${campus.id}`} className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">
              See all {campus.shortName} listings →
            </Link>
          </p>
        )}
      </section>

      {stores.length > 0 && (
        <section className="mt-10">
          <h2 className={h2Cls}>Stores at {campus.shortName}</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {stores.map((s) => <StoreCard key={s.id} s={s} />)}
          </div>
        </section>
      )}

      <section className="mt-10 rounded-lg border border-line bg-[#f7f5fb] px-5 py-6 sm:px-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div>
          <h2 className="text-xl font-bold text-ink">Sell to {campus.shortName} students</h2>
          <p className="mt-1.5 max-w-2xl text-[15px] text-[#62646a]">
            Open a free storefront, list your products in minutes, and let buyers on campus
            find you. No commission currently, and buyers pay on delivery after inspecting.
          </p>
        </div>
        <div className="mt-5 shrink-0 sm:mt-0">{sellCta}</div>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>{campus.shortName} questions</h2>
        <div className="mt-4"><FaqList faqs={faqs} /></div>
      </section>
    </div>
  );
}
