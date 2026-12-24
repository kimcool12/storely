"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import TurnstileBox from "@/components/auth/TurnstileBox";
import CodeField from "@/components/auth/CodeField";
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
  // set once the code has been asked for
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  async function send(e) {
    e.preventDefault();
    if (!email.trim() || (NEEDS_CAPTCHA && !captcha) || busy) return;
    setBusy(true);
    setError("");

    try {
      const sent = await api("/auth/forgot", {
        method: "POST",
        body: { email: email.trim(), captcha_token: captcha },
      });
      setToken(sent.token);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
    setCaptcha("");
    setCaptchaKey((k) => k + 1);
  }

  const ready = code.length === 6 && password.length >= 8;

  async function save(e) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");

    try {
      await api("/auth/reset", {
        method: "POST",
        body: { token, code, password },
      });
    } catch (problem) {
      setBusy(false);
      setError(problem.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  if (token) {
    return (
      <AuthPage>
        <AuthTopBar onBack={() => setToken("")} />
        <AuthStep key="code" onSubmit={save}>
          <AuthHeading
            title="Set a new password"
            subtitle={`If ${email.trim()} has an account, we’ve sent it a code.`}
          />
          <CodeField token={token} value={code} onChange={setCode} />
          <Input
            label="New password"
            size="large"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="large" full disabled={!ready || busy}>
            {busy ? "Saving..." : "Save password"}
          </Button>
        </AuthStep>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <AuthTopBar backHref="/login" />
      <AuthStep onSubmit={send}>
        <AuthHeading
          title="Forgot your password?"
          subtitle="Enter your email and we’ll send you a code."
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

        <Button
          type="submit"
          size="large"
          full
          disabled={!email.trim() || (NEEDS_CAPTCHA && !captcha) || busy}
        >
          {busy ? "Sending..." : "Send code"}
        </Button>
        <SwitchLink text="Remembered it?" linkText="Log in" href="/login" />
      </AuthStep>
    </AuthPage>
  );
}
