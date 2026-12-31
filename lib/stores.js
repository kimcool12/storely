import { cache } from "react";
import { serverApi } from "@/lib/server";
import { toBrand } from "@/lib/storeBrand";

// A store with its products, reviews and real numbers, as buyers see it.
// A link nobody has shows the "not found" page.
export const fetchStoreBySlug = cache(async (slug) => {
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
      plan: store.plan,
      city: store.city,
      whatsappNumber: store.whatsapp_number,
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
});

// just what the loading screen needs; null when there is no such store
export const fetchLoaderBrand = cache(async (slug) => {
  const base = process.env.BACKEND_URL || "http://localhost:8080";
  try {
    const res = await fetch(
      `${base}/api/public/stores/${encodeURIComponent(slug)}/brand`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const b = await res.json();
    return {
      slug: b.slug,
      name: b.name,
      plan: b.plan,
      logoUrl: b.logo_url,
      color: b.brand_color,
      loader: b.loader,
    };
  } catch {
    return null;
  }
});
