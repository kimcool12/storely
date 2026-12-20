import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import { formatPhone } from "@/lib/phone";
import ProfileView from "@/components/dashboard/ProfileView";

export default async function ProfilePage() {
  await connection();
  const { supabase, user, plan, stores } = await getSellerContext();

  const [{ data: profile }, { data: storeRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, plan, plan_expires_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("stores")
      .select("id, name, slug, verified, whatsapp_number")
      .eq("owner_id", user.id)
      .order("created_at"),
  ]);

  const rows = storeRows ?? [];
  const activeById = Object.fromEntries(stores.map((s) => [s.id, s.active]));

  const storedPlan = profile?.plan ?? "free";
  const expiresAt = profile?.plan_expires_at ?? null;
  const expired =
    storedPlan !== "free" && expiresAt && new Date(expiresAt) <= new Date();
  const endsOn = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-GB", {
        timeZone: "Africa/Lagos",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <ProfileView
      name={profile?.full_name?.trim() || user.email.split("@")[0]}
      email={user.email}
      phone={rows[0] ? formatPhone(rows[0].whatsapp_number) : ""}
      plan={plan}
      storedPlan={storedPlan}
      expired={Boolean(expired)}
      endsOn={endsOn}
      stores={rows.map((s) => ({
        name: s.name,
        slug: s.slug,
        verified: s.verified,
        active: activeById[s.id] ?? true,
      }))}
    />
  );
}
