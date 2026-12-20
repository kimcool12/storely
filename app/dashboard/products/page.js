import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import ProductsView from "./ProductsView";

export default async function ProductsPage() {
  await connection();
  const { supabase, plan, stores } = await getSellerContext();

  let products = [];
  if (stores.length > 0) {
    const { data } = await supabase
      .from("products")
      .select("id, store_id, name, price, category, available, image_url")
      .in(
        "store_id",
        stores.map((s) => s.id),
      )
      .order("created_at", { ascending: false });
    products = data ?? [];
  }

  return (
    <ProductsView
      plan={plan}
      stores={stores}
      initialProducts={products.map((p) => ({
        id: p.id,
        storeId: p.store_id,
        name: p.name,
        price: p.price,
        category: p.category,
        available: p.available,
        imageUrl: p.image_url,
      }))}
    />
  );
}
