"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import styles from "./ReportButton.module.scss";

// the same words the API accepts
const REASONS = [
  "Scam or fake",
  "Offensive",
  "Not allowed for sale",
  "Wrong information",
];

export default function ReportButton({ kind, id }) {
  const [state, setState] = useState("closed"); // closed, open, sending, sent
  const [error, setError] = useState("");

  async function send(reason) {
    setState("sending");
    setError("");
    try {
      await api("/public/reports", {
        method: "POST",
        body: { kind, id, reason },
      });
      setState("sent");
    } catch (e) {
      setError(e.message);
      setState("open");
    }
  }

  if (state === "sent") {
    return (
      <p className={styles.thanks} role="status">
        Thank you. Storely will look at it.
      </p>
    );
  }
  return (
    <div className={styles.report}>
      <button
        type="button"
        className={styles.link}
        aria-expanded={state !== "closed"}
        onClick={() => setState(state === "closed" ? "open" : "closed")}
      >
        Report this {kind}
      </button>
      {state !== "closed" && (
        <div className={styles.reasons}>
          {REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              disabled={state === "sending"}
              onClick={() => send(reason)}
            >
              {reason}
            </button>
          ))}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
