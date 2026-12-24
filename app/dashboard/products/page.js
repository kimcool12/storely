import { connection } from "next/server";
import { getMe, serverApi } from "@/lib/server";
import ProductsView from "./ProductsView";

export default async function ProductsPage() {
  await connection();
  const [{ user, stores }, products] = await Promise.all([
    getMe(),
    serverApi("/products"),
  ]);

  return (
    <ProductsView
      plan={user.plan}
      stores={stores ?? []}
      initialProducts={(products ?? []).map((p) => ({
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
