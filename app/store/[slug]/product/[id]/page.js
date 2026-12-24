import { notFound } from "next/navigation";
import { connection } from "next/server";
import { fetchStoreBySlug } from "@/lib/stores";
import BrandShell from "@/components/brand/BrandShell";
import ProductDetailView from "@/components/store/ProductDetailView";

export default async function ProductPage({ params }) {
  await connection();
  const { slug, id } = await params;

  const store = await fetchStoreBySlug(slug);
  if (!store.active) notFound();

  const product = store.products.find((p) => String(p.id) === id);
  if (!product) notFound();

  return (
    <BrandShell brand={store.brand}>
      <ProductDetailView
        product={product}
        store={{
          name: store.name,
          slug: store.slug,
          verified: store.verified,
          whatsappNumber: store.whatsappNumber,
          deliveryFee: store.deliveryFee,
          orders: store.stats.orders,
          rating: store.stats.rating,
        }}
      />
    </BrandShell>
  );
}
