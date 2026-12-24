import type { Metadata } from "next";
import { abs, OG_IMAGE } from "@/lib/seo";
const title = "Discover Student Stores on Lagos Campuses";
const description = "Find student-owned storefronts across LASUSTECH, UNILAG, LASU, YABATECH and other Lagos campuses on VibeMarket. Shop real listings and chat with sellers in-app.";
export const metadata: Metadata = { title, description,
  alternates: { canonical: abs("/stores") },
  openGraph: { title: `${title} · VibeMarket`, description, url: abs("/stores"),
    type: "website", siteName: "VibeMarket", locale: "en_NG", images: [{ url: OG_IMAGE, alt: "VibeMarket" }] },
  twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [OG_IMAGE] } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
