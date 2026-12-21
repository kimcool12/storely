import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OrderTrackView from "@/components/order/OrderTrackView";

export default async function OrderPage({ params }) {
  await connection();
  const { ref } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase.rpc("get_order", { p_ref: ref });
  if (!order) notFound();

  return <OrderTrackView refCode={ref} initialOrder={order} />;
}
