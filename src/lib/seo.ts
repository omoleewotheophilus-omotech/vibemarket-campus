/** Central SEO constants. Canonical domain is the apex; www redirects to it. */
export const SITE_URL = "https://vibemarket.com.ng";
export const SITE_NAME = "VibeMarket";
export const SITE_TITLE = "VibeMarket — Lagos Campus Student Marketplace";
export const SITE_DESCRIPTION =
  "Buy and sell on Lagos campuses with VibeMarket: student stores at LASUSTECH, UNILAG, LASU and YABATECH, in-app orders and pay on delivery.";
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

const clamp160 = (s: string) =>
  s.length <= 160 ? s : s.slice(0, 159).replace(/\s+\S*$/, "") + "…";

/**
 * Meta description within Bing/Google guidance (120-160 chars): clamp long
 * text at a word boundary; pad short seller copy with the factual fallback
 * so dynamic pages never ship a too-short description.
 */
export function metaDescription(text: string | undefined | null, fallback: string): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  const fb = fallback.replace(/\s+/g, " ").trim();
  if (!clean) return clamp160(fb);
  if (clean.length >= 120) return clamp160(clean);
  if (!fb || clean.toLowerCase().includes(fb.toLowerCase())) return clamp160(clean);
  const sep = /[.!?…]$/.test(clean) ? " " : ". ";
  return clamp160(clean + sep + fb);
}
