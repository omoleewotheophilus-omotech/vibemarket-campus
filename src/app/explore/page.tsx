import ExploreClient from "@/components/ExploreClient";

// Server wrapper passes query params as props so the H1 and intro render in
// the initial HTML for crawlers (useSearchParams would suspend them out).
export default async function ExplorePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";
  return <ExploreClient initial={{
    search: one(sp.search), category: one(sp.category),
    campus: one(sp.campus), sort: one(sp.sort),
  }} />;
}
