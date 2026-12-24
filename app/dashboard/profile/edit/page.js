import { connection } from "next/server";
import { getMe } from "@/lib/server";
import EditProfileForm from "@/components/dashboard/EditProfileForm";

export default async function EditProfilePage() {
  await connection();
  const { user } = await getMe();

  return <EditProfileForm fullName={user.full_name} email={user.email} />;
}
