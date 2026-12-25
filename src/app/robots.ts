import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const PRIVATE_PATHS = [
  "/admin", "/api/", "/profile", "/orders", "/messages", "/saved",
  "/notifications", "/sell$", "/sell/", "/verify-email", "/login",
  "/forgot-password", "/reset-password", "/offline",
];

/** Reputable AI answer/search crawlers are explicitly welcome on public
 *  content (AEO/GEO); private areas stay disallowed for every agent. */
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "PerplexityBot", "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent, allow: "/", disallow: PRIVATE_PATHS,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
