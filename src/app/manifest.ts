import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "VibeMarket — Your Campus. Your Marketplace.", short_name: "VibeMarket",
    description: "Lagos student campus marketplace: buy and sell products and services on campus.",
    id: "/", start_url: "/", scope: "/", display: "standalone", orientation: "portrait", lang: "en", dir: "ltr", categories: ["shopping", "education"], background_color: "#ffffff", theme_color: "#6d28d9",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ] };
}
