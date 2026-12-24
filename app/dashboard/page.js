import { connection } from "next/server";
import { getMe, serverApi } from "@/lib/server";
import DashboardView from "./DashboardView";

export default async function DashboardPage() {
  await connection();
  const [{ user, stores }, data] = await Promise.all([
    getMe(),
    serverApi("/orders"),
  ]);

  return (
    <DashboardView
      sellerName={user.full_name || user.email.split("@")[0]}
      stores={stores ?? []}
      initialOrders={(data.orders ?? []).map((o) => ({
        id: o.id,
        number: o.id,
        storeSlug: o.store_slug,
        createdAt: o.created_at,
        buyer: o.buyer_name,
        items: o.items ?? [],
        total: o.total,
        status: o.status,
      }))}
      deliveredTotal={data.delivered_total}
      rating={data.rating}
    />
  );
}
