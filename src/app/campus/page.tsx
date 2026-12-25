import type { Metadata } from "next";
import Link from "next/link";
import { readDB } from "@/lib/db";
import { LAGOS_CAMPUSES } from "@/lib/types";
import { abs } from "@/lib/seo";
import { breadcrumbJsonLd, campusSlug } from "@/lib/content";
import { Breadcrumbs, pageWrap, h1Cls, leadCls } from "@/components/content";
import JsonLd from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lagos Campuses on VibeMarket — Buy and Sell by Campus",
  description:
    "Browse VibeMarket by Lagos campus: LASUSTECH, UNILAG, LASU, LASUED, YABATECH, Pan-Atlantic, Caleb, Augustine, Anchor, FCET Akoka, and NOUN Lagos. Free storefronts, listings in ₦, pay on delivery.",
  alternates: { canonical: "/campus" },
  openGraph: {
    title: "Lagos Campuses on VibeMarket",
    description: "Buy and sell with students on your Lagos campus. Free storefronts, in-app orders, pay on delivery after inspecting the item.",
    type: "website", url: abs("/campus"),
  },
};

export default async function CampusIndexPage() {
  const db = await readDB();
  return (
    <div className={pageWrap}>
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "ItemList",
          name: "Lagos campuses on VibeMarket",
          itemListElement: LAGOS_CAMPUSES.map((c, i) => ({
            "@type": "ListItem", position: i + 1,
            name: `${c.shortName} — ${c.name}`,
            url: abs(`/campus/${campusSlug(c)}`),
          })),
        },
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Campuses", path: "/campus" }]),
      ]} />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Campuses" }]} />
      <h1 className={h1Cls}>Buy and sell by Lagos campus</h1>
      <p className={leadCls}>
        VibeMarket is a student marketplace for campuses across Lagos, Nigeria. Choose your
        campus to see live listings and stores near you, priced in ₦, with pay on delivery
        after inspecting the item at a campus meetup. Sellers can open a free storefront on
        any campus below.
      </p>
      <ul className="mt-8 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {LAGOS_CAMPUSES.map((c) => {
          const products = db.products.filter((p) => p.campusId === c.id && p.isAvailable).length;
          const stores = db.stores.filter((s) => s.campusId === c.id).length;
          return (
            <li key={c.id}>
              <Link href={`/campus/${campusSlug(c)}`} className="block rounded-lg border border-line bg-white p-4 transition hover:border-brand-200 hover:shadow-card">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-ink">{c.shortName}</span>
                  <span className="shrink-0 text-brand-700" aria-hidden="true">→</span>
                </span>
                <span className="mt-0.5 block text-sm text-[#62646a]">{c.name} · {c.city}</span>
                <span className="mt-2 block text-[13px] text-muted">
                  {products} listing{products === 1 ? "" : "s"} · {stores} store{stores === 1 ? "" : "s"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
