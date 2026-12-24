/** Central SEO constants. Canonical domain is the apex; www redirects to it. */
export const SITE_URL = "https://vibemarket.com.ng";
export const SITE_NAME = "VibeMarket";
export const SITE_TITLE = "VibeMarket — Lagos Campus Student Marketplace";
export const SITE_DESCRIPTION =
  "Buy and sell on Lagos campuses with VibeMarket, the student marketplace for LASUSTECH, UNILAG, LASU, YABATECH and more. Shop fashion, phones, food, textbooks and services in ₦, chat and order in-app, or open your own campus storefront.";
export const OG_IMAGE = "/opengraph-image";
export const KEYWORDS = [
  "VibeMarket", "campus marketplace Lagos", "student marketplace Nigeria",
  "LASUSTECH marketplace", "UNILAG marketplace", "LASU marketplace", "YABATECH marketplace",
  "buy and sell on campus", "student sellers Lagos", "campus storefront",
  "second hand textbooks Lagos", "student fashion Lagos",
];

/** Absolute URL for a site path. */
export const abs = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * OG/Twitter image for a record: use its real image only when it is a public
 * http(s) URL. Uploaded product/store images are data URLs, which crawlers
 * cannot fetch, so those fall back to the branded OG image.
 */
export const ogImageFor = (url?: string | null) =>
  url && /^https?:\/\//.test(url) ? url : OG_IMAGE;

/** Trim a description to a search-friendly length without cutting mid-word. */
export function metaDescription(text: string | undefined | null, fallback: string): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return fallback;
  if (clean.length <= 160) return clean;
  return clean.slice(0, 157).replace(/\s+\S*$/, "") + "…";
}
