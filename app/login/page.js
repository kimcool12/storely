"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import { createClient } from "@/lib/supabase/client";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  GoogleButton,
  OrDivider,
  SwitchLink,
} from "@/components/auth/AuthParts";
import styles from "./page.module.scss";

export default function LoginPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [networkFailed, setNetworkFailed] = useState(false);

  const valid = identifier.trim() !== "" && password !== "";

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy) return;

    const value = identifier.trim();

    if (!value.includes("@")) {
      setError(
        "Log in with your email for now. WhatsApp number login comes later.",
      );
      return;
    }

    setBusy(true);
    setError("");

    const { data, error: signInError } = await supabase.auth.signInWithPassword(
      {
        email: value,
        password,
      },
    );

    if (signInError || !data?.session) {
      setBusy(false);
      const network = !signInError || isNetworkError(signInError);
      setNetworkFailed(network);
      setError(
        network
          ? NETWORK_MESSAGE
          : signInError.code === "invalid_credentials"
            ? "Wrong email or password."
            : signInError.message,
      );
      return;
    }

    setNetworkFailed(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthPage>
      <AuthTopBar backHref="/" />
      <AuthStep onSubmit={handleSubmit}>
        <AuthHeading
          title="Welcome back"
          subtitle="Log in to manage your store and orders."
        />

        <GoogleButton>Continue with Google</GoogleButton>
        <OrDivider />

        <div className={styles.form}>
          <Input
            label="Email or WhatsApp number"
            size="large"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com"
            autoComplete="username"
          />
          <Input
            label="Password"
            size="large"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            labelAction={
              <Link href="/forgot-password" className={styles.forgot}>
                Forgot password?
              </Link>
            }
          />
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <Button type="submit" size="large" full disabled={!valid || busy}>
          {busy ? "Logging in..." : networkFailed ? "Try again" : "Log in"}
        </Button>

        <SwitchLink
          text="New here?"
          linkText="Create your store"
          href="/signup"
        />
      </AuthStep>
    </AuthPage>
  );
}
