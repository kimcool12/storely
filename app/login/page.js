"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import TurnstileBox from "@/components/auth/TurnstileBox";
import { api } from "@/lib/api";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  SwitchLink,
} from "@/components/auth/AuthParts";
import styles from "./page.module.scss";

const NEEDS_CAPTCHA = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaRound, setCaptchaRound] = useState(0);

  const valid = identifier.trim() !== "" && password !== "";
  const humanOk = !NEEDS_CAPTCHA || captchaToken !== "";

  // a CAPTCHA token works only once, so every try needs a fresh check
  function freshCaptcha() {
    setCaptchaToken("");
    setCaptchaRound((n) => n + 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!valid || busy || !humanOk) return;

    const value = identifier.trim();

    setBusy(true);
    setError("");

    try {
      await api("/auth/login", {
        method: "POST",
        body: { email: value, password, captcha_token: captchaToken },
      });
    } catch (problem) {
      setBusy(false);
      freshCaptcha();
      setError(problem.message);
      return;
    }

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

        <div className={styles.form}>
          <Input
            label="Email"
            type="email"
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

        <TurnstileBox key={captchaRound} onToken={setCaptchaToken} />

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="large"
          full
          disabled={!valid || busy || !humanOk}
        >
          {busy ? "Logging in..." : "Log in"}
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
