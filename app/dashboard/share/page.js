import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ShareView from "@/components/share/ShareView";

export default async function SharePage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: storeRows, error } = await supabase
    .from("stores")
    .select("id, name, slug, verified")
    .eq("owner_id", user.id)
    .order("created_at");

  if (error) console.error("share stores query failed:", error);

  const stores = storeRows ?? [];
  const accessList = await Promise.all(
    stores.map((s) => supabase.rpc("store_access", { p_store_id: s.id })),
  );

  // a paused store's link is switched off, so don't offer to share it
  const activeStores = stores
    .filter((s, i) => accessList[i].data?.[0]?.active ?? true)
    .map((s) => ({ name: s.name, slug: s.slug, verified: s.verified }));

  if (stores.length > 0 && activeStores.length === 0) {
    return (
      <p>Your store is paused. Upgrade your plan to share its link again.</p>
    );
  }

  return <ShareView stores={activeStores} />;
}
