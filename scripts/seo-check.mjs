#!/usr/bin/env node
/**
 * SEO/GEO guard: every public indexable page must ship exactly one <h1> in
 * the initial HTML and a meta description of 120-160 characters (Bing flags
 * missing H1 and too-long/short descriptions). Usage:
 *   node scripts/seo-check.mjs [baseUrl]   (default http://localhost:3000)
 * Exits non-zero on any failure.
 */
const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");

const routes = [
  "/", "/explore", "/explore?category=Fashion%20and%20Clothing",
  "/stores", "/about", "/faq", "/sell-on-vibemarket",
  "/campus", "/campus/lasustech", "/campus/unilag", "/campus/fcet-akoka",
  "/campus/other-lagos", "/register", "/login",
];

// Discover one real product, store and review page from the sitemap.
try {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const product = locs.find((u) => u.includes("/product/"));
  const store = locs.find((u) => u.includes("/store/"));
  if (product) routes.push(new URL(product).pathname);
  if (store) {
    routes.push(new URL(store).pathname);
    routes.push(`/review/${new URL(store).pathname.split("/store/")[1]}`);
  }
} catch { /* sitemap optional for local runs */ }

const decode = (s) => s
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&apos;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">");

let failures = 0;
for (const route of routes) {
  const res = await fetch(base + route, { redirect: "follow" });
  const html = await res.text();
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  const h1s = [...body.matchAll(/<h1[\s>]/gi)].length;
  const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)
    || html.match(/<meta[^>]+content="([^"]*)"[^>]+name="description"/i);
  const desc = descMatch ? decode(descMatch[1]) : "";
  const ok = res.status === 200 && h1s === 1 && desc.length >= 120 && desc.length <= 160;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${route} status=${res.status} h1=${h1s} desc=${desc.length} chars`);
  if (!ok && desc) console.log(`     desc: ${desc}`);
}
console.log(failures ? `\n${failures} route(s) failed SEO check` : "\nAll routes pass SEO check");
process.exit(failures ? 1 : 0);
