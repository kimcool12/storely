import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getSellerContext() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: storeRows }, { data: plan }] = await Promise.all([
    supabase
      .from("stores")
      .select("id, name, slug")
      .eq("owner_id", user.id)
      .order("created_at"),
    supabase.rpc("my_plan"),
  ]);

  const rows = storeRows ?? [];
  const access = await Promise.all(
    rows.map((s) => supabase.rpc("store_access", { p_store_id: s.id })),
  );

  return {
    supabase,
    user,
    plan: plan ?? "free",
    stores: rows.map((s, i) => ({
      ...s,
      active: access[i].data?.[0]?.active ?? true,
    })),
  };
}
