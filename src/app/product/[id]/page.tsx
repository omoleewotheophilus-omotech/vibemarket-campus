import type { Metadata } from "next";
import { readDB } from "@/lib/db";
import { formatNaira } from "@/lib/types";
import { SITE_URL, abs, metaDescription, ogImageFor } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import ProductDetail from "@/components/ProductDetail";
import { visibleReviews } from "@/lib/trust";

export const dynamic = "force-dynamic";

async function load(id: string) {
  const db = await readDB();
  const p = db.products.find((x) => x.id === id);
  if (!p) return null;
  const store = db.stores.find((s) => s.id === p.storeId);
  const campus = db.campuses.find((c) => c.id === p.campusId);
  const reviews = visibleReviews(db, db.reviews.filter((r) => r.productId === p.id));
  return { p, store, campus, reviews };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: "Product not found", robots: { index: false, follow: false } };
  const { p, store, campus } = data;
  const title = `${p.name} — ${formatNaira(p.price)}`;
  const description = metaDescription(p.description,
    `${p.name} for ${formatNaira(p.price)}${store ? ` from ${store.name}` : ""}${campus ? ` at ${campus.shortName}` : ""} on VibeMarket, the Lagos campus marketplace. Chat in-app, inspect at a campus meetup, then pay on delivery.`);
  const url = abs(`/product/${p.id}`);
  const image = ogImageFor(p.images?.[0]);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: `${title} · VibeMarket`, description, url, type: "website",
      siteName: "VibeMarket", locale: "en_NG", images: [{ url: image, alt: p.name }] },
    twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [image] },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) return <ProductDetail id={id} />;
  const { p, store, campus, reviews } = data;
  const rating = reviews.length
    ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null;
  return <>
    <JsonLd data={[
      { "@context": "https://schema.org", "@type": "Product",
        name: p.name,
        description: metaDescription(p.description, `${p.name} on VibeMarket.`),
        category: p.category,
        ...(/^https?:\/\//.test(p.images?.[0] || "") ? { image: p.images[0] } : {}),
        ...(store ? { brand: { "@type": "Brand", name: store.name } } : {}),
        ...(rating ? { aggregateRating: { "@type": "AggregateRating",
          ratingValue: rating, reviewCount: reviews.length } } : {}),
        offers: { "@type": "Offer", url: abs(`/product/${p.id}`),
          priceCurrency: "NGN", price: p.price,
          availability: p.isAvailable && (p.stock === null || p.stock > 0)
            ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          ...(store ? { seller: { "@type": "Organization", name: store.name,
            url: abs(`/store/${store.slug}`) } } : {}),
          ...(campus ? { areaServed: `${campus.shortName}, ${campus.city}` } : {}) } },
      { "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: p.category,
            item: abs(`/explore?category=${encodeURIComponent(p.category)}`) },
          ...(store ? [{ "@type": "ListItem", position: 3, name: store.name,
            item: abs(`/store/${store.slug}`) }] : []),
          { "@type": "ListItem", position: store ? 4 : 3, name: p.name,
            item: abs(`/product/${p.id}`) },
        ] },
    ]} />
    <ProductDetail id={id} initialName={p.name} />
  </>;
}
