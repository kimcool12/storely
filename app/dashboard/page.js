"use client";
import { useMemo } from "react";
import Screen from "@/components/dashboard/Screen";
import { useData } from "@/lib/cache";
import DashboardView from "./DashboardView";

export default function DashboardPage() {
  const me = useData("/me");
  const orders = useData("/orders");
  const rows = useMemo(
    () =>
      (orders.data?.orders ?? []).map((o) => ({
        id: o.id,
        number: o.id,
        storeSlug: o.store_slug,
        createdAt: o.created_at,
        buyer: o.buyer_name,
        items: o.items ?? [],
        total: o.total,
        status: o.status,
      })),
    [orders.data],
  );

  return (
    <Screen queries={[me, orders]}>
      {({ user, stores }, data) => (
        <DashboardView
          sellerName={user.full_name || user.email.split("@")[0]}
          stores={stores ?? []}
          initialOrders={rows}
          deliveredTotal={data.delivered_total}
          rating={data.rating}
        />
      )}
    </Screen>
  );
}
