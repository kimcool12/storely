import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import ShareView from "@/components/dashboard/ShareView";

export default async function SharePage() {
  await connection();
  const { supabase, user, stores } = await getSellerContext();

  let verifiedById = {};
  if (stores.length > 0) {
    const { data } = await supabase
      .from("stores")
      .select("id, verified")
      .eq("owner_id", user.id);
    verifiedById = Object.fromEntries(
      (data ?? []).map((s) => [s.id, s.verified]),
    );
  }

  return (
    <ShareView
      stores={stores.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        active: s.active,
        verified: verifiedById[s.id] ?? false,
      }))}
    />
  );
}
