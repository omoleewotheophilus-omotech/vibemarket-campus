import type { Metadata } from "next";
import { abs, OG_IMAGE } from "@/lib/seo";
const title = "Join VibeMarket — Buy and Sell on Campus";
const description = "Create a free VibeMarket account to buy from student sellers across Lagos campuses, or open your own campus storefront and start selling today.";
export const metadata: Metadata = { title, description,
  alternates: { canonical: abs("/register") },
  openGraph: { title: `${title} · VibeMarket`, description, url: abs("/register"),
    type: "website", siteName: "VibeMarket", locale: "en_NG", images: [{ url: OG_IMAGE, alt: "VibeMarket" }] },
  twitter: { card: "summary_large_image", title: `${title} · VibeMarket`, description, images: [OG_IMAGE] } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
