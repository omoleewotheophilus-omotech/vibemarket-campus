import type { Metadata, Viewport } from "next";
import "./globals.css";
import Chrome from "@/components/Chrome";

export const metadata: Metadata = {
  title: { default: "VibeMarket — Your Campus. Your Marketplace.", template: "%s · VibeMarket" },
  description: "Discover products and services from students and businesses across Lagos campuses — LASUSTECH, UNILAG, LASU, YABATECH and more. Shop in ₦, order and chat in-app, and sell from your own campus storefront.",
  applicationName: "VibeMarket",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "VibeMarket", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
  openGraph: { title: "VibeMarket — Everything You Need. Right Around Campus.",
    description: "The Lagos student campus marketplace. Your Campus. Your Marketplace.", type: "website", siteName: "VibeMarket" },
};
export const viewport: Viewport = { themeColor: "#6d28d9", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  </head><body><Chrome>{children}</Chrome></body></html>;
}
