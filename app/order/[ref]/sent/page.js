import { connection } from "next/server";
import { serverApi } from "@/lib/server";
import { fetchStoreBySlug } from "@/lib/stores";
import BrandShell from "@/components/brand/BrandShell";
import OrderSentView from "@/components/order/OrderSentView";

export default async function OrderSentPage({ params }) {
  await connection();
  const { ref } = await params;
  const order = await serverApi(`/public/orders/${encodeURIComponent(ref)}`);

  const { brand } = await fetchStoreBySlug(order.store.slug);

  return (
    <BrandShell brand={brand}>
      <OrderSentView refCode={ref} order={order} />
    </BrandShell>
  );
}
