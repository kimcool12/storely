import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import { PRODUCT_LIMITS } from "@/lib/plans";
import ProductForm from "@/components/dashboard/ProductForm";

export default async function NewProductPage({ searchParams }) {
  await connection();
  const { store: storeSlug } = await searchParams;
  const { supabase, plan, stores } = await getSellerContext();

  let count = 0;
  if (stores.length > 0) {
    const result = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .in(
        "store_id",
        stores.map((s) => s.id),
      );
    count = result.count ?? 0;
  }

  return (
    <ProductForm
      stores={stores}
      initialSlug={storeSlug}
      atLimit={count >= PRODUCT_LIMITS[plan]}
    />
  );
}
