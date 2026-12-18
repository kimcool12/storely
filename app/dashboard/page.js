import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import DashboardView from "./DashboardView";

export default async function DashboardPage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: storeRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("stores")
      .select("id, name, slug")
      .eq("owner_id", user.id)
      .order("created_at"),
  ]);

  const stores = storeRows ?? [];
  const storeIds = stores.map((s) => s.id);

  const accessList = await Promise.all(
    stores.map((s) => supabase.rpc("store_access", { p_store_id: s.id })),
  );
  const storesWithAccess = stores.map((s, i) => ({
    name: s.name,
    slug: s.slug,
    active: accessList[i].data?.[0]?.active ?? true,
  }));

  let orders = [];
  let deliveredTotal = 0;
  let rating = null;

  if (storeIds.length > 0) {
    const [{ data: orderRows }, { count }, { data: reviewRows }] =
      await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, order_number, store_id, buyer_name, total, status, created_at, order_items(name, qty)",
          )
          .in("store_id", storeIds)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .in("store_id", storeIds)
          .eq("status", "delivered"),
        supabase.from("reviews").select("rating").in("store_id", storeIds),
      ]);

    const slugById = Object.fromEntries(stores.map((s) => [s.id, s.slug]));

    orders = (orderRows ?? []).map((o) => ({
      id: o.id,
      number: o.order_number,
      storeSlug: slugById[o.store_id],
      createdAt: o.created_at,
      buyer: o.buyer_name,
      items: o.order_items,
      total: o.total,
      status: o.status,
    }));

    deliveredTotal = count ?? 0;

    if (reviewRows?.length) {
      const sum = reviewRows.reduce((s, r) => s + r.rating, 0);
      rating = Math.round((sum / reviewRows.length) * 10) / 10;
    }
  }

  const name = profile?.full_name?.trim() || user.email.split("@")[0];

  return (
    <DashboardView
      sellerName={name}
      stores={storesWithAccess}
      initialOrders={orders}
      deliveredTotal={deliveredTotal}
      rating={rating}
    />
  );
}
