"use client";
import Screen from "@/components/dashboard/Screen";
import EditProfileForm from "@/components/dashboard/EditProfileForm";
import { useData } from "@/lib/cache";

export default function EditProfilePage() {
  const me = useData("/me");

  return (
    <Screen queries={[me]} confirmed>
      {({ user }) => (
        <EditProfileForm fullName={user.full_name} email={user.email} />
      )}
    </Screen>
  );
}
