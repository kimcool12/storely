import { connection } from "next/server";
import { fetchStoreBySlug } from "@/lib/stores";
import ReviewsView from "@/components/store/ReviewsView";
import BrandShell from "@/components/brand/BrandShell";

export default async function ReviewsPage({ params }) {
  await connection();
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);

  return (
    <BrandShell brand={store.brand}>
      <ReviewsView
        store={{ name: store.name, slug: store.slug }}
        average={store.stats.rating}
        deliveredOrders={store.stats.orders}
        reviews={store.reviews}
      />
    </BrandShell>
  );
}
