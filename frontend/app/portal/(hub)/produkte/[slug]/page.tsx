import ProductDetailView from "@/components/portal/products/ProductDetailView";

export const metadata = { title: "Produkt - Unternehmens-Hub - Tracebuild" };

export default function ProduktDetailPage({ params }: { params: { slug: string } }) {
  return <ProductDetailView slug={params.slug} />;
}
