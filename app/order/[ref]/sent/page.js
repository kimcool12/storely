import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import OrderSentView from "@/components/order/OrderSentView";

export default async function OrderSentPage({ params }) {
  await connection();
  const { ref } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase.rpc("get_order", { p_ref: ref });
  if (!order) notFound();

  return <OrderSentView refCode={ref} order={order} />;
}
