import { connection } from "next/server";
import { serverApi } from "@/lib/server";
import { fetchStoreBySlug } from "@/lib/stores";
import BrandShell from "@/components/brand/BrandShell";
import OrderTrackView from "@/components/order/OrderTrackView";

export default async function OrderPage({ params }) {
  await connection();
  const { ref } = await params;
  const order = await serverApi(`/public/orders/${encodeURIComponent(ref)}`);

  const { brand } = await fetchStoreBySlug(order.store.slug);

  return (
    <BrandShell brand={brand}>
      <OrderTrackView refCode={ref} initialOrder={order} />
    </BrandShell>
  );
}
