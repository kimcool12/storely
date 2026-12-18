"use client";
import { useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import Input from "@/components/ui/Input/Input";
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
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const valid = identifier.trim() !== "" && password !== "";

  function handleSubmit(e) {
    e.preventDefault();
    // Supabase sign-in goes here later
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

        <Button type="submit" size="large" full disabled={!valid}>
          Log in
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
