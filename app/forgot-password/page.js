"use client";
import { useState } from "react";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import TurnstileBox from "@/components/auth/TurnstileBox";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  SwitchLink,
} from "@/components/auth/AuthParts";
import { api } from "@/lib/api";
import styles from "./page.module.scss";

const NEEDS_CAPTCHA = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send(e) {
    e.preventDefault();
    if (!email.trim() || (NEEDS_CAPTCHA && !captcha) || busy) return;
    setBusy(true);
    setError("");

    try {
      await api("/auth/forgot", {
        method: "POST",
        body: { email: email.trim(), captcha_token: captcha },
      });
      setSent(true);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
    setCaptcha("");
    setCaptchaKey((k) => k + 1);
  }

  return (
    <AuthPage>
      <AuthTopBar backHref="/login" />
      <AuthStep onSubmit={send}>
        <AuthHeading
          title="Forgot your password?"
          subtitle="Enter your email and we’ll send you a reset link."
        />
        <Input
          label="Email"
          size="large"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
        <TurnstileBox key={captchaKey} onToken={setCaptcha} />

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {sent && (
          <p className={styles.success} role="status">
            If that email has an account, a reset link is on its way.
          </p>
        )}

        <Button
          type="submit"
          size="large"
          full
          disabled={!email.trim() || (NEEDS_CAPTCHA && !captcha) || busy}
        >
          {busy ? "Sending..." : "Send reset link"}
        </Button>
        <SwitchLink text="Remembered it?" linkText="Log in" href="/login" />
      </AuthStep>
    </AuthPage>
  );
}
