"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Input from "@/components/ui/Input/Input";
import { createClient } from "@/lib/supabase/client";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";
import styles from "./EditProfileForm.module.scss";

export default function EditProfileForm({ userId, fullName, email }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [name, setName] = useState(fullName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const valid = name.trim() !== "";

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy) return;

    setBusy(true);
    setError("");

    const { data, error: saveError } = await supabase
      .from("profiles")
      .update({ full_name: name.trim() })
      .eq("id", userId)
      .select("id");

    if (saveError || !data?.length) {
      setBusy(false);
      setError(
        isNetworkError(saveError)
          ? NETWORK_MESSAGE
          : "We couldn’t save your name. Please try again.",
      );
      return;
    }

    router.push("/dashboard/profile");
    router.refresh();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.topbar}>
        <Link
          href="/dashboard/profile"
          className={styles.back}
          aria-label="Go back"
        >
          <Icon name="back" size={24} />
        </Link>
        <h1 className={styles.heading}>Edit profile</h1>
      </div>

      <Input
        label="Full name"
        size="large"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoComplete="name"
        maxLength={80}
      />

      <Input
        label="Email"
        size="large"
        value={email}
        disabled
        readOnly
        hint="Your email can’t be changed here."
      />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <Button type="submit" size="large" full disabled={!valid || busy}>
        {busy ? "Saving..." : "Save changes"}
      </Button>
      <Button href="/dashboard/profile" size="large" variant="secondary" full>
        Cancel
      </Button>
    </form>
  );
}
