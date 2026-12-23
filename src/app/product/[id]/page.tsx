import type { Metadata } from "next";
import { readDB } from "@/lib/db";
import { formatNaira } from "@/lib/types";
import ProductDetail from "@/components/ProductDetail";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const db = await readDB();
  const p = db.products.find((x) => x.id === id);
  if (!p) return { title: "Product not found" };
  return { title: `${p.name} — ${formatNaira(p.price)}`, description: p.description?.slice(0, 160) || `${p.name} on VibeMarket, the Lagos campus marketplace.` };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductDetail id={(await params).id} />;
}
