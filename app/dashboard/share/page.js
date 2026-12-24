import { connection } from "next/server";
import { getMe } from "@/lib/server";
import ShareView from "@/components/dashboard/ShareView";

export default async function SharePage() {
  await connection();
  const { stores } = await getMe();

  return <ShareView stores={stores ?? []} />;
}
