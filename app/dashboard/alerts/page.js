"use client";
import Screen from "@/components/dashboard/Screen";
import AlertsView from "@/components/dashboard/AlertsView";
import { useData } from "@/lib/cache";

export default function AlertsPage() {
  const alerts = useData("/notifications");

  return (
    <Screen queries={[alerts]}>
      {({ items }) => <AlertsView items={items ?? []} />}
    </Screen>
  );
}
