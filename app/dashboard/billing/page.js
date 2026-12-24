import { connection } from "next/server";
import { getMe, serverApi } from "@/lib/server";
import BillingView from "@/components/dashboard/BillingView";

export default async function BillingPage() {
  await connection();
  const [{ user }, payments] = await Promise.all([
    getMe(),
    serverApi("/billing/payments"),
  ]);

  return <BillingView user={user} payments={payments ?? []} />;
}
