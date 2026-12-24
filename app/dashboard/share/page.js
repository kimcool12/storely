"use client";
import Screen from "@/components/dashboard/Screen";
import ShareView from "@/components/dashboard/ShareView";
import { useData } from "@/lib/cache";

export default function SharePage() {
  const me = useData("/me");

  return (
    <Screen queries={[me]}>
      {({ stores }) => <ShareView stores={stores ?? []} />}
    </Screen>
  );
}
