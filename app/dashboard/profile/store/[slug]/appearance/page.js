import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import AppearanceView from "@/components/dashboard/AppearanceView";

export default async function AppearancePage({ params }) {
  await connection();
  const { slug } = await params;
  const { supabase, user, plan, stores } = await getSellerContext();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, logo_url, brand_color")
    .eq("slug", slug)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!store) notFound();

  return (
    <AppearanceView
      key={store.slug}
      store={store}
      stores={stores.map((s) => ({ name: s.name, slug: s.slug }))}
      paid={plan !== "free"}
    />
  );
}
