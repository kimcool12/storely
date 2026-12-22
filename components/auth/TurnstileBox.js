"use client";
import { Turnstile } from "@marsidev/react-turnstile";

// Gives you a one-time token once the visitor passes the check.
// Change the `key` on this component to get a fresh check (tokens work once).
export default function TurnstileBox({ onToken }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;

  return (
    <Turnstile
      siteKey={siteKey}
      onSuccess={onToken}
      onExpire={() => onToken("")}
      onError={() => onToken("")}
      options={{ theme: "light", size: "flexible" }}
    />
  );
}
