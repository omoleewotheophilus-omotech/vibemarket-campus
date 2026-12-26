import Link from "next/link";
import { readDB } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { EmptyState, ProductCard, Section, StoreCard, productGrid } from "@/components/ui";
import { publicSellerResponse, reliability, reviewSummary, visibleReviews } from "@/lib/trust";
import { foundingSummary, isFoundingStore } from "@/lib/growth";
import HeroSearch from "@/components/HeroSearch";
import HeroShowcase from "@/components/HeroShowcase";
import { selectShowcasePool, fairSectionOrder } from "@/lib/showcase";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, SITE_DESCRIPTION, abs } from "@/lib/seo";
import { ALL_FAQS, faqJsonLd } from "@/lib/content";
import { FaqList } from "@/components/content";

export const dynamic = "force-dynamic";

/* Simple line icons per category (no emoji). */
const CATEGORY_ICONS: Record<string, string> = {
  "Fashion and Clothing": "M9 4 4 7l2 3 2-1v11h8V9l2 1 2-3-5-3a3 3 0 0 1-6 0Z",
  "Shoes and Footwear": "M3 16c4 0 7-1 9-3l2 2c2 1 4 1.5 7 1.5V19H3Z M14 13l1.5-4L19 11",
  "Phones and Electronics": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M11 18h2",
  "Beauty and Skincare": "M10 3h4v4h-4z M9 7h6l1 13H8Z",
  "Food and Drinks": "M5 3v8M3 3v4a2 2 0 0 0 4 0V3M5 11v10M18 3c-2 2-2.5 5-1 8h1v10M18 3v18",
  "Books and Academic Materials": "M5 4a1 1 0 0 1 1-1h13v16H6a1 1 0 0 0-1 1Z M5 19a1 1 0 0 1 1-1h13v3H6a1 1 0 0 1-1-1Z",
  "Accessories": "M6 8h12l1 12H5Z M9 8V6a3 3 0 0 1 6 0v2",
  "Home and Living": "M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5",
  "Gadgets": "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1ZM20 14h-3v6h2a1 1 0 0 0 1-1Z",
  "Services": "M14.5 6.5a4 4 0 0 1 5.6-3.7l-3 3 1.4 2.8 3-1A4 4 0 0 1 17 12L7.5 21.5a2.1 2.1 0 0 1-3-3L14 9a4 4 0 0 1 .5-2.5Z",
  "Other": "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
};

export default async function Home() {
  const db = await readDB();
  const enrich = (p: (typeof db.products)[number]) => {
    const store = db.stores.find((s) => s.id === p.storeId);
    const reviews = visibleReviews(db, db.reviews.filter((r) => r.productId === p.id));
    return { ...p, storeName: store?.name || "Store", storeSlug: store?.slug || "",
      storeLogoUrl: store?.logoUrl || "", storeVerified: !!store?.verified,
      storeFounding: store ? isFoundingStore(db, store) : false, storeFeatured: !!store?.featured,
      reviewCount: reviews.length,
      rating: reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null };
  };
  const avail = db.products.filter((p) => p.isAvailable);
  // Recently added, fairly ordered: newest first but max 2 per store while
  // other stores wait, so one active seller cannot fill the section.
  const recent = fairSectionOrder(
    [...avail].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), 8, 2);
  const storeCreated = new Map(db.stores.map((st) => [st.id, st.createdAt]));
  const showcase = selectShowcasePool(avail, storeCreated, { cap: 24 }).map((p) => {
    const store = db.stores.find((st) => st.id === p.storeId);
    const campus = db.campuses.find((c) => c.id === p.campusId);
    return { id: p.id, name: p.name, price: p.price, image: p.images?.[0] || null,
      storeName: store?.name || "Store", campus: campus?.shortName || "", category: p.category };
  });
  const popular = [...avail].sort((a, b) =>
    (b.views + db.savedProducts.filter((s) => s.productId === b.id).length * 3) -
    (a.views + db.savedProducts.filter((s) => s.productId === a.id).length * 3)).slice(0, 8);
  const enrichStoreCard = (s: (typeof db.stores)[number]) => {
    const summary = reviewSummary(visibleReviews(db, db.reviews.filter((r) => r.storeId === s.id)));
    return { ...s, founding: isFoundingStore(db, s), featured: !!s.featured,
      rating: summary.rating, reviewCount: summary.total, reliability: reliability(db, s.ownerId),
      response: publicSellerResponse(db, s),
      productCount: db.products.filter((p) => p.storeId === s.id && p.isAvailable).length };
  };
  const stores = [...db.stores].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map(enrichStoreCard);
  const featuredStores = db.stores.filter((s) => s.featured)
    .sort((a, b) => (b.featuredAt || "").localeCompare(a.featuredAt || "")).slice(0, 8).map(enrichStoreCard);
  const featuredIds = new Set(featuredStores.map((s) => s.id));
  const featuredProducts = [...avail].filter((p) => featuredIds.has(p.storeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
  const founding = foundingSummary(db);
  const sellCta = <Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">Open your storefront</Link>;
  const popularSearches = ["Sneakers", "iPhone", "Jollof", "Textbooks", "Skincare", "Haircut"];

  return <>
    <JsonLd data={[
      { "@context": "https://schema.org", "@type": "Organization", name: "VibeMarket",
        url: SITE_URL, logo: abs("/icon-512.png"), email: "officialvibemarket@gmail.com",
        description: SITE_DESCRIPTION,
        areaServed: { "@type": "City", name: "Lagos, Nigeria" } },
      { "@context": "https://schema.org", "@type": "WebSite", name: "VibeMarket",
        url: SITE_URL, inLanguage: "en-NG",
        potentialAction: { "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/explore?search={search_term_string}` },
          "query-input": "required name=search_term_string" } },
      faqJsonLd(ALL_FAQS.filter((f) => [
        "What is VibeMarket?",
        "How does pay on delivery work on VibeMarket?",
        "Is it free to open a store on VibeMarket?",
        "Which campuses does VibeMarket cover?",
      ].includes(f.q))),
    ]} />
    <section className="border-b border-line bg-[#f7f5fb]">
      <div className="mx-auto grid max-w-site items-center gap-10 px-4 py-10 sm:py-16 lg:grid-cols-[1.15fr_.85fr] lg:px-8">
        <div className="min-w-0">
        <h1 className="max-w-2xl text-[28px] min-[400px]:text-[32px] font-bold leading-[1.15] tracking-tight text-ink sm:text-[44px]">
          Everything you need, <span className="text-brand-700">right around campus.</span>
        </h1>
        <p className="mt-4 max-w-xl text-base text-[#62646a] sm:text-lg">
          Discover products and services from students and businesses across Lagos campuses — LASUSTECH, UNILAG, LASU, YABATECH and more. Order in-app, inspect at a campus meetup, then pay on delivery.
        </p>
        <HeroSearch />
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span className="font-semibold text-ink">Popular:</span>
          {popularSearches.map((s) => (
            <Link key={s} href={`/explore?search=${encodeURIComponent(s)}`}
              className="inline-flex min-h-[40px] items-center rounded-full border border-[#c5c6c9] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#62646a] transition hover:border-ink hover:text-ink">{s}</Link>
          ))}
        </p>
        </div>
        <div className="min-w-0">
          {showcase.length >= 2 ? <HeroShowcase initial={showcase} /> : (
            <div className="rounded-lg border border-line bg-white p-6">
              <h2 className="text-base font-bold text-ink">Now open across Lagos campuses</h2>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-[#62646a]">
                {[["LASUSTECH, Ikorodu", "lasustech"], ["UNILAG, Akoka", "unilag"], ["LASU, Ojo", "lasu"], ["YABATECH, Yaba", "yabatech"], ["LASUED", "lasued"], ["Pan-Atlantic University", "pau"], ["Caleb University", "caleb"], ["Anchor University", "anchor"]].map(([label, slug]) => (
                  <li key={slug}>
                    <Link href={`/campus/${slug}`} className="flex min-h-[32px] items-center gap-2 hover:text-brand-700 hover:underline">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />{label}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-sm text-muted">Student sellers publish listings immediately — no approval wait, verification optional.</p>
            </div>
          )}
        </div>
      </div>
    </section>

    <Section title="Shop by category">
      <div className="grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
        {CATEGORIES.map((c) => {
          const count = avail.filter((p) => p.category === c).length;
          return <Link key={c} href={`/explore?category=${encodeURIComponent(c)}`}
            className="group min-w-0 rounded-lg border border-line bg-white p-4 transition hover:border-brand-200 hover:shadow-card">
            <svg className="h-7 w-7 text-brand-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CATEGORY_ICONS[c]} /></svg>
            <div className="mt-3 text-sm font-semibold leading-snug text-ink group-hover:text-brand-700">{c}</div>
            <div className="mt-0.5 text-[13px] text-muted">{count} listing{count === 1 ? "" : "s"}</div>
          </Link>;
        })}
      </div>
    </Section>

    {(featuredStores.length > 0 || featuredProducts.length > 0) && <>
      {featuredProducts.length > 0 && <Section title="Featured products" href="/explore">
        <div className={productGrid}>{featuredProducts.map((p) => <ProductCard key={p.id} p={enrich(p)} />)}</div>
      </Section>}
      {featuredStores.length > 0 && <Section title="Featured stores" href="/stores">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {featuredStores.map((s) => <StoreCard key={s.id} s={s} />)}</div>
        <p className="mt-3 text-[13px] text-muted">Featured stores are chosen by VibeMarket. Founding Sellers — the first {founding.limit} stores on the platform — carry the Founding Seller badge.</p>
      </Section>}
    </>}

    <Section title="Recently added" href="/explore">
      {recent.length ? <div className={productGrid}>{recent.map((p) => <ProductCard key={p.id} p={enrich(p)} />)}</div>
        : <EmptyState title="No products yet — be the first seller on campus" text="VibeMarket just launched for Lagos campuses. Listings from student sellers will appear here as soon as they publish — no approval wait." action={sellCta} />}
    </Section>

    {popular.length > 0 && <Section title="Popular on campus" href="/explore?sort=popular">
      <div className={productGrid}>{popular.map((p) => <ProductCard key={p.id} p={enrich(p)} />)}</div>
    </Section>}

    <Section title="Discover sellers" href="/stores">
      {stores.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">{stores.map((s) => <StoreCard key={s.id} s={s} />)}</div>
        : <EmptyState title="No stores yet" text="Student storefronts will show up here. Got something to sell? Your store can be live in minutes, and listings publish immediately." action={sellCta} />}
    </Section>

    <Section title="Questions about VibeMarket" href="/faq">
      <FaqList faqs={ALL_FAQS.filter((f) => [
        "What is VibeMarket?",
        "How does pay on delivery work on VibeMarket?",
        "Is it free to open a store on VibeMarket?",
        "Which campuses does VibeMarket cover?",
      ].includes(f.q))} />
      <p className="mt-4 flex flex-wrap gap-x-2 gap-y-2">
        {[["LASUSTECH", "lasustech"], ["UNILAG", "unilag"], ["LASU", "lasu"], ["YABATECH", "yabatech"], ["LASUED", "lasued"], ["All campuses", null]].map(([label, slug]) => (
          <Link key={label} href={slug ? `/campus/${slug}` : "/campus"}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#c5c6c9] bg-white px-3.5 py-1.5 text-sm font-medium text-[#404145] transition hover:border-brand-600 hover:text-brand-700">
            {label}
          </Link>
        ))}
      </p>
    </Section>

    <section className="mx-auto max-w-site px-4 pb-14 lg:px-8">
      <div className="rounded-lg border border-line bg-[#f7f5fb] px-5 py-7 sm:px-6 sm:py-8 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div>
          <h3 className="text-xl font-bold text-ink">Shop your campus, or every campus in Lagos</h3>
          <p className="mt-1.5 max-w-2xl text-[15px] text-[#62646a]">Order in-app, chat with the seller, agree a campus meetup, inspect the item, then pay on delivery. From LASUSTECH and UNILAG to LASU, YABATECH and beyond.</p>
        </div>
        <Link href="/explore" className="mt-5 inline-flex min-h-[44px] shrink-0 items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700 sm:mt-0">Explore the marketplace</Link>
      </div>
    </section>
  </>;
}
