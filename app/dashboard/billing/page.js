"use client";
import Screen from "@/components/dashboard/Screen";
import BillingView from "@/components/dashboard/BillingView";
import { useData } from "@/lib/cache";

export default function BillingPage() {
  const me = useData("/me");
  const payments = useData("/billing/payments");

  return (
    <Screen queries={[me, payments]}>
      {({ user }, list) => <BillingView user={user} payments={list ?? []} />}
    </Screen>
  );
}
