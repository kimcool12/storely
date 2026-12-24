"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
} from "@/components/auth/AuthParts";
import { api } from "@/lib/api";
import styles from "../forgot-password/page.module.scss";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    if (password.length < 8 || busy) return;
    setBusy(true);
    setError("");

    try {
      const token = new URLSearchParams(window.location.search).get("token");
      await api("/auth/reset", {
        method: "POST",
        body: { token: token ?? "", password },
      });
    } catch (problem) {
      setBusy(false);
      setError(problem.message);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <AuthPage>
      <AuthTopBar backHref="/login" />
      <AuthStep onSubmit={save}>
        <AuthHeading
          title="Set a new password"
          subtitle="Use at least 8 characters."
        />
        <Input
          label="New password"
          size="large"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button
          type="submit"
          size="large"
          full
          disabled={password.length < 8 || busy}
        >
          {busy ? "Saving..." : "Save password"}
        </Button>
      </AuthStep>
    </AuthPage>
  );
}
