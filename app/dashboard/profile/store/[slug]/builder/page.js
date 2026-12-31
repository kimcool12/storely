"use client";
import { notFound, useParams } from "next/navigation";
import Screen from "@/components/dashboard/Screen";
import BuilderView from "@/components/dashboard/BuilderView";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import { useData } from "@/lib/cache";

export default function BuilderPage() {
  const { slug } = useParams();
  const me = useData("/me");
  const stores = me.data?.stores ?? [];
  const store = stores.find((s) => s.slug === slug);
  if (!store && me.confirmed) notFound();

  return (
    <Screen queries={[me]} confirmed>
      {() =>
        store ? (
          <BuilderView
            key={store.slug}
            store={store}
            plan={store.plan}
          />
        ) : (
          <Skeleton />
        )
      }
    </Screen>
  );
}
