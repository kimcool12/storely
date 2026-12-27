"use client";
import Screen from "@/components/dashboard/Screen";
import ProfileView from "@/components/dashboard/ProfileView";
import { useData } from "@/lib/cache";
import { formatPhone } from "@/lib/phone";
import { formatDate } from "@/lib/reviews";

export default function ProfilePage() {
  const me = useData("/me");

  return (
    <Screen queries={[me]}>
      {({ user, stores, admin }) => {
        const rows = stores ?? [];
        return (
          <ProfileView
            name={user.full_name || user.email.split("@")[0]}
            email={user.email}
            phone={rows[0] ? formatPhone(rows[0].whatsapp_number) : ""}
            plan={user.plan}
            storedPlan={user.stored_plan}
            expired={user.stored_plan !== "free" && user.plan === "free"}
            endsOn={
              user.plan_expires_at ? formatDate(user.plan_expires_at) : null
            }
            stores={rows}
            admin={admin}
          />
        );
      }}
    </Screen>
  );
}
