import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMe, serverApi } from "@/lib/server";
import StoreSettingsView from "@/components/dashboard/StoreSettingsView";

export default async function StoreSettingsPage({ params }) {
  await connection();
  const { slug } = await params;
  const { user, stores } = await getMe();
  const store = (stores ?? []).find((s) => s.slug === slug);
  if (!store) notFound();

  const [products, progress] = await Promise.all([
    serverApi("/products"),
    serverApi(`/stores/${store.id}/progress`),
  ]);

  return (
    <StoreSettingsView
      key={store.slug}
      store={store}
      productCount={
        (products ?? []).filter((p) => p.store_id === store.id).length
      }
      progress={progress}
      plan={user.plan}
    />
  );
}
