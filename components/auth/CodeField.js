"use client";
import { useEffect, useState } from "react";
import Input from "@/components/ui/Input/Input";
import { api } from "@/lib/api";
import styles from "./CodeField.module.scss";

const WAIT = 30;

// The 6-digit code from the email, with a way to ask for another.
export default function CodeField({ token, value, onChange }) {
  const [wait, setWait] = useState(WAIT);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    setWait(WAIT);
    try {
      await api("/auth/resend", { method: "POST", body: { token } });
      setNote("We sent a new code.");
    } catch (problem) {
      setNote(problem.message);
    }
  }

  return (
    <div>
      <Input
        label="6-digit code"
        size="large"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={(e) =>
          onChange(e.target.value.replace(/\D/g, "").slice(0, 6))
        }
        placeholder="000000"
      />
      <div className={styles.row}>
        <span role="status">{note || "Check your spam folder too."}</span>
        <button
          type="button"
          className={styles.resend}
          onClick={resend}
          disabled={wait > 0}
        >
          {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
        </button>
      </div>
    </div>
  );
}
