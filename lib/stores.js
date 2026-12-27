import { serverApi } from "@/lib/server";
import { toBrand } from "@/lib/storeBrand";

// A store with its products, reviews and real numbers, as buyers see it.
// A link nobody has shows the "not found" page.
export async function fetchStoreBySlug(slug) {
  const { store, products, reviews, stats } = await serverApi(
    `/public/stores/${encodeURIComponent(slug)}`,
  );

  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    location: store.city,
    verified: store.verified,
    whatsappNumber: store.whatsapp_number,
    deliveryFee: store.delivery_fee,
    active: store.active,
    brand: toBrand({
      slug: store.slug,
      name: store.name,
      logoUrl: store.logo_url,
      color: store.brand_color,
      theme: store.theme,
      paid: store.paid,
    }),
    stats,
    products: products ?? [],
    reviews: (reviews ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      text: r.text,
      bought: r.bought,
      boughtAt: r.bought_at,
      photoUrl: r.photo_url,
      reply: r.reply,
    })),
  };
}
