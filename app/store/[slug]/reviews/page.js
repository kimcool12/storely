import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { reviewPhotoUrl } from "@/lib/reviews";
import ReviewsView from "@/components/store/ReviewsView";

export default async function ReviewsPage({ params }) {
  await connection();
  const { slug } = await params;
  const supabase = await createClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", slug)
    .maybeSingle();

  if (!store) notFound();

  const [{ data: rows }, { data: stats }] = await Promise.all([
    supabase
      .from("reviews")
      .select(
        "id, reviewer_name, rating, text, bought, bought_at, photo_path, seller_reply",
      )
      .eq("store_id", store.id)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_store_stats", { p_store_id: store.id }),
  ]);

  const s = stats?.[0];

  return (
    <ReviewsView
      store={{ name: store.name, slug: store.slug }}
      average={s?.rating ? Number(s.rating) : null}
      deliveredOrders={Number(s?.delivered_orders ?? 0)}
      reviews={(rows ?? []).map((r) => ({
        id: r.id,
        name: r.reviewer_name,
        rating: r.rating,
        text: r.text,
        bought: r.bought,
        boughtAt: r.bought_at,
        photoUrl: reviewPhotoUrl(r.photo_path),
        reply: r.seller_reply,
      }))}
    />
  );
}
