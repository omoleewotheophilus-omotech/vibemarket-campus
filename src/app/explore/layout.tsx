import type { Metadata } from "next";
import { abs, OG_IMAGE } from "@/lib/seo";
const title = "Explore Products and Services on Lagos Campuses";
const description = "Browse fashion, shoes, phones, beauty, food, textbooks, gadgets and student services across LASUSTECH, UNILAG, LASU, YABATECH and other Lagos campuses. Filter by category, campus and price in ₦.";
export const metadata: Metadata = { title, description,
  alternates: { canonical: abs("/explore") },
  openGraph: { title: `${title} · VibeMarket`, description, url: abs("/explore"),
    type: "website", siteName: "VibeMarket", locale: "en_NG", images: [{ url: OG_IMAGE, alt: "VibeMarket" }] },
  twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [OG_IMAGE] } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
