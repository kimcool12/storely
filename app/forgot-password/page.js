"use client";
import { useState } from "react";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import CaptchaBox from "@/components/auth/CaptchaBox";
import {
  AuthPage,
  AuthStep,
  AuthTopBar,
  AuthHeading,
  SwitchLink,
} from "@/components/auth/AuthParts";
import { createClient } from "@/lib/supabase/client";
import styles from "./page.module.scss";

export default function ForgotPasswordPage() {
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send(e) {
    e.preventDefault();
    if (!email.trim() || !captcha || busy) return;
    setBusy(true);
    setError("");

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
        captchaToken: captcha,
      },
    );

    setBusy(false);
    setCaptcha("");
    setCaptchaKey((k) => k + 1);

    if (resetError) {
      setError("We couldn’t send the email. Wait a minute and try again.");
      return;
    }
    setSent(true);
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
        <CaptchaBox key={captchaKey} onToken={setCaptcha} />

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
          disabled={!email.trim() || !captcha || busy}
        >
          {busy ? "Sending..." : "Send reset link"}
        </Button>
        <SwitchLink text="Remembered it?" linkText="Log in" href="/login" />
      </AuthStep>
    </AuthPage>
  );
}
