"use client";
import { useMemo } from "react";
import Screen from "@/components/dashboard/Screen";
import { useData } from "@/lib/cache";
import ProductsView from "./ProductsView";

export default function ProductsPage() {
  const me = useData("/me");
  const products = useData("/products");
  const rows = useMemo(
    () =>
      (products.data ?? []).map((p) => ({
        id: p.id,
        storeId: p.store_id,
        name: p.name,
        price: p.price,
        category: p.category,
        available: p.available,
        hidden: p.hidden,
        imageUrl: p.image_url,
      })),
    [products.data],
  );

  return (
    <Screen queries={[me, products]}>
      {({ user, stores }) => (
        <ProductsView
          plan={user.plan}
          stores={stores ?? []}
          initialProducts={rows}
        />
      )}
    </Screen>
  );
}
