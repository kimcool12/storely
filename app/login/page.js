"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
import TurnstileBox from "@/components/auth/TurnstileBox";
import { fetchWithTimeout, NETWORK_MESSAGE } from "@/lib/network";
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

const NEEDS_CAPTCHA = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

function waitText(seconds) {
  if (seconds >= 3600) return "1 hour";
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [networkFailed, setNetworkFailed] = useState(false);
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

    if (!value.includes("@")) {
      setError(
        "Log in with your email for now. WhatsApp number login comes later.",
      );
      return;
    }

    setBusy(true);
    setError("");

    let result = {};
    let status = 0;
    try {
      const res = await fetchWithTimeout("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, password, captchaToken }),
      });
      status = res.status;
      result = await res.json().catch(() => ({}));
    } catch {
      setBusy(false);
      setNetworkFailed(true);
      setError(NETWORK_MESSAGE);
      freshCaptcha();
      return;
    }

    if (status === 200 && result.ok) {
      setNetworkFailed(false);
      router.push("/dashboard");
      router.refresh();
      return;
    }

    setBusy(false);
    setNetworkFailed(false);
    freshCaptcha();

    if (result.error === "captcha") {
      setError("Please confirm you’re not a robot, then try again.");
    } else if (status === 429) {
      setError(
        `Too many failed attempts. Please try again in ${waitText(result.retryAfter ?? 3600)}.`,
      );
    } else if (status === 401) {
      const left = result.attemptsLeft;
      setError(
        left !== undefined && left <= 3
          ? `Wrong email or password. ${left} attempt${left === 1 ? "" : "s"} left before a 1-hour pause.`
          : "Wrong email or password.",
      );
    } else {
      setError(result.message ?? "We couldn’t log you in. Please try again.");
    }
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
