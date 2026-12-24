import { connection } from "next/server";
import { serverApi } from "@/lib/server";
import AlertsView from "@/components/dashboard/AlertsView";

export default async function AlertsPage() {
  await connection();
  const { items } = await serverApi("/notifications");

  return <AlertsView items={items ?? []} />;
}
