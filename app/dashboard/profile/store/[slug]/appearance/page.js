import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getMe } from "@/lib/server";
import AppearanceView from "@/components/dashboard/AppearanceView";

export default async function AppearancePage({ params }) {
  await connection();
  const { slug } = await params;
  const { stores } = await getMe();
  const store = (stores ?? []).find((s) => s.slug === slug);
  if (!store) notFound();

  return (
    <AppearanceView
      key={store.slug}
      store={store}
      stores={stores.map((s) => ({ name: s.name, slug: s.slug }))}
      paid={store.paid}
    />
  );
}
