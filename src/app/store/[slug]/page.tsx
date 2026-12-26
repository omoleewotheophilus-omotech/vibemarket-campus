import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { readDB } from "@/lib/db";
import { EmptyState, ProductCard, RatingSummary, ReliabilityLine, ReportButton, ResponseLine, ReviewKindBadge, Stars, VerifiedBadge, FoundingBadge, FeaturedBadge, productGrid } from "@/components/ui";
import { foundingRank, isFoundingStore } from "@/lib/growth";
import ShareButton from "@/components/ShareButton";
import MessageSellerButton from "@/components/MessageSellerButton";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, abs, metaDescription, ogImageFor } from "@/lib/seo";
import { publicSellerResponse, reliability, reviewSummary, visibleReviews } from "@/lib/trust";
import { formatRelative } from "@/lib/time";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const db = await readDB();
  const store = db.stores.find((s) => s.slug === slug);
  if (!store) return null;
  const products = db.products.filter((p) => p.storeId === store.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((p) => { const rev = visibleReviews(db, db.reviews.filter((r) => r.productId === p.id));
      return { ...p, storeName: store.name, storeSlug: store.slug, storeLogoUrl: store.logoUrl || "", storeVerified: store.verified,
        storeFounding: isFoundingStore(db, store), storeFeatured: !!store.featured,
        reviewCount: rev.length, rating: rev.length ? Math.round((rev.reduce((a, r) => a + r.rating, 0) / rev.length) * 10) / 10 : null }; });
  const reviews = visibleReviews(db, db.reviews.filter((r) => r.storeId === store.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({ ...r, kind: r.kind || "verified_order" as const,
      buyerName: r.buyerName || db.users.find((u) => u.id === r.buyerId)?.name || "Buyer" }));
  const campus = db.campuses.find((c) => c.id === store.campusId);
  return { store, products, reviews, campus, founding: isFoundingStore(db, store),
    foundingRank: foundingRank(db, store.id),
    summary: reviewSummary(reviews), sellerReliability: reliability(db, store.ownerId),
    sellerResponse: publicSellerResponse(db, store) };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return { title: "Store not found", robots: { index: false, follow: false } };
  const { store, campus, products } = data;
  const title = `${store.name}${campus ? ` — ${campus.shortName}` : ""}`;
  const description = metaDescription(store.description,
    `${store.name} on VibeMarket, the Lagos campus marketplace${campus ? ` at ${campus.shortName}, ${campus.city}` : ""}. ${products.length} product${products.length === 1 ? "" : "s"} listed — shop, chat and order in-app, pay on delivery.`);
  const url = abs(`/store/${store.slug}`);
  const image = ogImageFor(store.coverUrl || store.logoUrl);
  return { title, description, alternates: { canonical: url },
    openGraph: { title: `${title} · VibeMarket`, description, url, type: "website",
      siteName: "VibeMarket", locale: "en_NG", images: [{ url: image, alt: store.name }] },
    twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [image] } };
}

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { store, products, reviews, campus, summary, sellerReliability, sellerResponse, founding, foundingRank: fRank } = data;
  const rating = summary.rating;
  return <div className="mx-auto max-w-site px-4 py-6">
    <JsonLd data={[
      { "@context": "https://schema.org", "@type": "Store", name: store.name,
        url: abs(`/store/${store.slug}`),
        description: metaDescription(store.description, `${store.name} on VibeMarket.`),
        ...(campus ? { areaServed: `${campus.shortName}, ${campus.city}` } : {}),
        ...(rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating, reviewCount: reviews.length } } : {}) },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Stores", item: abs("/stores") },
        { "@type": "ListItem", position: 3, name: store.name, item: abs(`/store/${store.slug}`) } ] },
    ]} />
    <div className="overflow-hidden rounded-lg bg-white shadow-card border border-line">
      <div className="h-32 sm:h-44 bg-brand-50">
        {store.coverUrl && <img src={store.coverUrl} alt={`${store.name} cover`}  className="h-full w-full object-cover" />}
      </div>
      <div className="p-4 pt-0 sm:p-7 sm:pt-0">
        <div className="-mt-8 mb-3 flex h-16 w-16 sm:-mt-10 sm:h-20 sm:w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-brand-100 text-3xl font-bold text-brand-700">
          {store.logoUrl ? <img src={store.logoUrl} alt={store.name} className="h-full w-full object-cover" /> : store.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="vm-wrap flex flex-wrap items-center gap-2 text-[22px] font-bold sm:text-3xl">{store.name}{store.verified && <VerifiedBadge />}{founding && <FoundingBadge />}{store.featured && <FeaturedBadge />}</h1>
            <p className="text-muted mt-1">{store.category} · {campus?.shortName} — {campus?.city}
              {!store.isAvailable && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[12px] font-semibold">Currently unavailable</span>}</p>
          </div>
          <ShareButton title={store.name} text={`Check out ${store.name} on VibeMarket`} />
        </div>
        {founding && <p className="mt-2 text-[13px] text-amber-800">Founding Seller{fRank ? ` #${fRank}` : ""} — one of the first 50 stores on VibeMarket.</p>}
        <div className="mt-3"><RatingSummary rating={summary.rating} total={summary.total}
          verifiedCount={summary.verifiedCount} customerCount={summary.customerCount} /></div>
        <div className="mt-1"><ReliabilityLine r={sellerReliability} /></div>
        <ResponseLine response={sellerResponse} className="mt-1" />
        {store.description && <p className="vm-wrap mt-3 max-w-3xl whitespace-pre-line text-gray-700">{store.description}</p>}
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <MessageSellerButton storeId={store.id} />
          {store.publicPhone && <a href={`tel:${store.publicPhone}`} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-brand-200 px-4 py-2 font-semibold text-brand-700 sm:flex-none">Call {store.publicPhone}</a>}
          {store.publicEmail && <a href={`mailto:${store.publicEmail}`} className="vm-wrap inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-brand-200 px-4 py-2 font-semibold text-brand-700 sm:flex-none">{store.publicEmail}</a>}
          <span className="ml-auto"><ReportButton targetType="store" targetId={store.id} /></span>
        </div>
      </div>
    </div>

    <h2 className="vm-wrap mb-4 mt-8 text-xl font-bold">Products from {store.name}</h2>
    {products.length ? <div className={productGrid}>{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      : <EmptyState title="No products listed yet" text="This seller has not published any products yet. Check back soon." />}

    <h2 className="mt-10 mb-2 text-xl font-bold">Reviews</h2>
    <div className="mb-4"><RatingSummary rating={summary.rating} total={summary.total}
      verifiedCount={summary.verifiedCount} customerCount={summary.customerCount} /></div>
    {reviews.length > 0
      ? <div className="grid gap-3 sm:grid-cols-2">
          {reviews.map((r) => <div key={r.id} className="rounded-lg border border-line bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} /><ReviewKindBadge kind={r.kind} /></div>
            {r.text && <p className="vm-wrap mt-1 text-gray-700">{r.text}</p>}
            <p className="mt-1 text-[12px] text-muted">{r.buyerName} · {formatRelative(r.createdAt)}</p>
          </div>)}
        </div>
      : <p className="text-sm text-muted">No reviews yet. Bought from {store.name} before?{" "}
          <Link href={`/review/${store.slug}`} className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">Leave a customer review</Link>.</p>}
    <p className="mt-8 text-sm text-muted">Selling on campus too? <Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">Open your own storefront</Link></p>
  </div>;
}
