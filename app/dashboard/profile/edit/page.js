import { connection } from "next/server";
import { getSellerContext } from "@/lib/seller";
import EditProfileForm from "@/components/dashboard/EditProfileForm";

export default async function EditProfilePage() {
  await connection();
  const { supabase, user } = await getSellerContext();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <EditProfileForm
      userId={user.id}
      fullName={profile?.full_name ?? ""}
      email={user.email}
    />
  );
}
