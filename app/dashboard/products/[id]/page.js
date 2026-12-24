"use client";
import { notFound, useParams } from "next/navigation";
import Screen from "@/components/dashboard/Screen";
import ProductForm from "@/components/dashboard/ProductForm";
import { useData } from "@/lib/cache";

export default function EditProductPage() {
  const { id } = useParams();
  if (!/^\d+$/.test(id)) notFound();

  // the API answers "not found" for another seller's product
  const me = useData("/me");
  const product = useData(`/products/${id}`);
  if (product.error?.status === 404) notFound();

  return (
    <Screen queries={[me, product]} confirmed>
      {({ stores }, p) => (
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
      )}
    </Screen>
  );
}
