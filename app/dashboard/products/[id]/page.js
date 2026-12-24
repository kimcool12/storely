import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMe, serverApi } from "@/lib/server";
import ProductForm from "@/components/dashboard/ProductForm";

export default async function EditProductPage({ params }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  // the API answers "not found" for another seller's product
  const [{ stores }, p] = await Promise.all([
    getMe(),
    serverApi(`/products/${id}`),
  ]);

  return (
    <ProductForm
      stores={stores ?? []}
      product={{
        id: p.id,
        storeId: p.store_id,
        name: p.name,
        price: p.price,
        category: p.category,
        description: p.description,
        available: p.available,
        imageUrl: p.image_url,
      }}
    />
  );
}
