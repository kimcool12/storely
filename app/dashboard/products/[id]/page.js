import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import ProductForm from "@/components/dashboard/ProductForm";

export default async function EditProductPage({ params }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const { supabase, stores } = await getSellerContext();

  const { data: p } = await supabase
    .from("products")
    .select(
      "id, store_id, name, price, category, description, available, image_url",
    )
    .eq("id", id)
    .maybeSingle();

  // only the owner of the store can open the edit screen
  if (!p || !stores.some((s) => s.id === p.store_id)) notFound();

  return (
    <ProductForm
      stores={stores}
      product={{
        id: p.id,
        storeId: p.store_id,
        name: p.name,
        price: p.price,
        category: p.category ?? "",
        description: p.description ?? "",
        available: p.available,
        imageUrl: p.image_url ?? "",
      }}
    />
  );
}
