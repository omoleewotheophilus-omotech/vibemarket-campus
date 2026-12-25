import type { Metadata, Viewport } from "next";
import "./globals.css";
import Chrome from "@/components/Chrome";
import { SITE_URL, SITE_TITLE, SITE_DESCRIPTION, KEYWORDS, OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s · VibeMarket" },
  description: SITE_DESCRIPTION,
  keywords: KEYWORDS,
  authors: [{ name: "VibeMarket", url: SITE_URL }],
  creator: "VibeMarket",
  publisher: "VibeMarket",
  applicationName: "VibeMarket",
  category: "shopping",
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "VibeMarket", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
  robots: { index: true, follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  // Google Search Console: set GOOGLE_SITE_VERIFICATION in Vercel env to the
  // token from the HTML-tag verification method; no code change needed.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  openGraph: { title: "VibeMarket — Your Campus. Your Marketplace.",
    description: SITE_DESCRIPTION, type: "website", siteName: "VibeMarket",
    url: SITE_URL, locale: "en_NG",
    images: [{ url: OG_IMAGE, width: 1200, height: 630,
      alt: "VibeMarket — Your Campus. Your Marketplace. vibemarket.com.ng" }] },
  twitter: { card: "summary_large_image",
    title: "VibeMarket — Your Campus. Your Marketplace.",
    description: SITE_DESCRIPTION, images: [OG_IMAGE] },
};
export const viewport: Viewport = { themeColor: "#6d28d9", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  </head><body><Chrome>{children}</Chrome></body></html>;
}
