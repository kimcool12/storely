import { createClient } from "@/lib/supabase/server";

// Loads a store with its products, reviews and real numbers.
// Returns null when no store has that link.
export async function fetchStoreBySlug(slug) {
  const supabase = await createClient();

  const { data: store, error } = await supabase
    .from("stores")
    .select(
      "id, name, slug, category, city, whatsapp_number, delivery_fee, verified",
    )
    .eq("slug", slug)
    .maybeSingle();

  if (error) console.error("store query failed:", error);
  if (!store) return null;

  const { data: accessRows } = await supabase.rpc("store_access", {
    p_store_id: store.id,
  });
  const access = accessRows?.[0];

  const base = {
    id: store.id,
    name: store.name,
    slug: store.slug,
    location: store.city,
    verified: store.verified,
    whatsappNumber: store.whatsapp_number,
    deliveryFee: store.delivery_fee,
    active: access?.active ?? false,
  };

  // paused store: nothing else is loaded or shown
  if (!base.active) {
    return {
      ...base,
      stats: { orders: 0, rating: null },
      products: [],
      reviews: [],
    };
  }

  const [{ data: products }, { data: reviews }, { data: stats }] =
    await Promise.all([
      supabase
        .from("products")
        .select("id, name, price, category, description, image_url")
        .eq("store_id", store.id)
        .eq("available", true)
        .order("created_at")
        .limit(access.product_limit),
      supabase
        .from("reviews")
        .select("id, reviewer_name, rating, text")
        .eq("store_id", store.id)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_store_stats", { p_store_id: store.id }),
    ]);

  const s = stats?.[0];

  return {
    ...base,
    stats: {
      orders: Number(s?.delivered_orders ?? 0),
      rating: s?.rating ? Number(s.rating) : null,
    },
    // a product without its own category uses the store's category
    products: (products ?? []).map((p) => ({
      ...p,
      category: p.category ?? store.category,
    })),
    // a review can only exist for a delivered order, so all are verified
    reviews: (reviews ?? []).map((r) => ({
      id: r.id,
      name: r.reviewer_name,
      rating: r.rating,
      text: r.text,
      verified: true,
    })),
  };
}
