import type { MetadataRoute } from "next";
import { readDB } from "@/lib/db";
import { CATEGORIES, LAGOS_CAMPUSES } from "@/lib/types";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Dynamic sitemap: static public pages + categories + real stores/products. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await readDB();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/explore`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/stores`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/register`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/sell-on-vibemarket`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/campus`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...LAGOS_CAMPUSES.map((c) => ({
      url: `${SITE_URL}/campus/${c.id}`,
      lastModified: now, changeFrequency: "daily" as const, priority: 0.8,
    })),
    ...CATEGORIES.map((c) => ({
      url: `${SITE_URL}/explore?category=${encodeURIComponent(c)}`,
      lastModified: now, changeFrequency: "daily" as const, priority: 0.7,
    })),
    ...db.stores.map((s) => ({
      url: `${SITE_URL}/store/${s.slug}`,
      lastModified: new Date(s.updatedAt || s.createdAt),
      changeFrequency: "weekly" as const, priority: 0.7,
    })),
    ...db.products.map((p) => ({
      url: `${SITE_URL}/product/${p.id}`,
      lastModified: new Date(p.updatedAt || p.createdAt),
      changeFrequency: "weekly" as const, priority: p.isAvailable ? 0.8 : 0.4,
    })),
  ];
  return entries;
}
