"use client";
import { notFound, useParams } from "next/navigation";
import Screen from "@/components/dashboard/Screen";
import AppearanceView from "@/components/dashboard/AppearanceView";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import { useData } from "@/lib/cache";

export default function AppearancePage() {
  const { slug } = useParams();
  const me = useData("/me");
  const stores = me.data?.stores ?? [];
  const store = stores.find((s) => s.slug === slug);
  if (!store && me.confirmed) notFound();

  return (
    <Screen queries={[me]} confirmed>
      {() =>
        store ? (
          <AppearanceView
            key={store.slug}
            store={store}
            stores={stores.map((s) => ({ name: s.name, slug: s.slug }))}
            paid={store.paid}
          />
        ) : (
          <Skeleton />
        )
      }
    </Screen>
  );
}
