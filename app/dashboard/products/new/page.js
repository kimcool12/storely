import { connection } from "next/server";
import { getMe } from "@/lib/server";
import { PRODUCT_LIMITS } from "@/lib/plans";
import ProductForm from "@/components/dashboard/ProductForm";

export default async function NewProductPage({ searchParams }) {
  await connection();
  const { store: storeSlug } = await searchParams;
  const { user, stores, product_count: count } = await getMe();

  return (
    <ProductForm
      stores={stores ?? []}
      initialSlug={storeSlug}
      atLimit={count >= PRODUCT_LIMITS[user.plan]}
    />
  );
}
