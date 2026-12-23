import { ProductForm } from "@/components/SellerForms";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductForm productId={(await params).id} />;
}
