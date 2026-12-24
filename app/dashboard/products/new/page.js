"use client";
import { useSearchParams } from "next/navigation";
import Screen from "@/components/dashboard/Screen";
import ProductForm from "@/components/dashboard/ProductForm";
import { useData } from "@/lib/cache";
import { PRODUCT_LIMITS } from "@/lib/plans";

export default function NewProductPage() {
  const storeSlug = useSearchParams().get("store") ?? undefined;
  const me = useData("/me");

  return (
    <Screen queries={[me]}>
      {({ user, stores, product_count: count }) => (
        <ProductForm
          stores={stores ?? []}
          initialSlug={storeSlug}
          atLimit={count >= PRODUCT_LIMITS[user.plan]}
        />
      )}
    </Screen>
  );
}
