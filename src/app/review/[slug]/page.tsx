import type { Metadata } from "next";
import { readDB } from "@/lib/db";
import { abs, metaDescription, ogImageFor, OG_IMAGE } from "@/lib/seo";
import ReviewStoreClient from "@/components/ReviewStoreClient";

export const dynamic = "force-dynamic";

async function loadStore(slug: string) {
  const db = await readDB();
  return db.stores.find((s) => s.slug === slug) || null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await loadStore(slug);
  if (!store) return { title: "Store not found", robots: { index: false, follow: false } };
  const title = `Review ${store.name}`;
  const description = metaDescription(null,
    `Review ${store.name} on VibeMarket, the Lagos campus student marketplace. Sign up free, leave a customer review and help students shop with confidence.`);
  const url = abs(`/review/${store.slug}`);
  const image = ogImageFor(store.coverUrl || store.logoUrl) || OG_IMAGE;
  return { title, description, alternates: { canonical: url },
    openGraph: { title: `${title} · VibeMarket`, description, url, type: "website",
      siteName: "VibeMarket", locale: "en_NG", images: [{ url: image, alt: store.name }] },
    twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [image] } };
}

export default async function ReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await loadStore(slug);
  return <ReviewStoreClient slug={slug} storeName={store?.name} />;
}
