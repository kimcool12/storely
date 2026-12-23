import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import StoreSettingsView from "@/components/dashboard/StoreSettingsView";

export default async function StoreSettingsPage({ params }) {
  await connection();
  const { slug } = await params;
  const { supabase, user, plan } = await getSellerContext();
  const { data: store } = await supabase
    .from("stores")
    .select(
      "id, name, slug, category, city, delivery_fee, whatsapp_number, verified",
    )
    .eq("slug", slug)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!store) notFound();

  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("store_id", store.id);

  const { data: progress } = await supabase.rpc("store_verification_progress", {
    p_store_id: store.id,
  });

  return (
    <StoreSettingsView
      key={store.slug}
      store={store}
      productCount={count ?? 0}
      progress={progress}
      plan={plan}
    />
  );
}
