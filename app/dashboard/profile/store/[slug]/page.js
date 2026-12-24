"use client";
import { notFound, useParams } from "next/navigation";
import Screen from "@/components/dashboard/Screen";
import StoreSettingsView from "@/components/dashboard/StoreSettingsView";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import { useData } from "@/lib/cache";

function Settings({ store, plan }) {
  const products = useData("/products");
  const progress = useData(`/stores/${store.id}/progress`);

  return (
    <Screen queries={[products, progress]} confirmed>
      {(list, badge) => (
        <StoreSettingsView
          store={store}
          productCount={(list ?? []).filter((p) => p.store_id === store.id).length}
          progress={badge}
          plan={plan}
        />
      )}
    </Screen>
  );
}

export default function StoreSettingsPage() {
  const { slug } = useParams();
  const me = useData("/me");
  const store = me.data?.stores?.find((s) => s.slug === slug);
  // only a confirmed list can say a store is missing (it may just be renamed)
  if (!store && me.confirmed) notFound();

  return (
    <Screen queries={[me]}>
      {({ user }) =>
        store ? (
          <Settings key={store.slug} store={store} plan={user.plan} />
        ) : (
          <Skeleton />
        )
      }
    </Screen>
  );
}
