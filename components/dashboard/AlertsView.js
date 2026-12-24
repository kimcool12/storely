"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/formatWhen";
import styles from "./Panel.module.scss";

const noChange = () => () => {};

export default function AlertsView({ items }) {
  const [asked, setAsked] = useState("");
  const permission = useSyncExternalStore(
    noChange,
    () => window.Notification?.permission ?? "unsupported",
    () => "unsupported",
  );

  // opening the page counts as reading
  useEffect(() => {
    api("/notifications/read", { method: "POST" }).catch(() => {});
  }, []);

  return (
    <main className={styles.page}>
      <Button href="/dashboard" variant="secondary" size="compact">
        Back to dashboard
      </Button>
      <h1 className={styles.title}>Alerts</h1>

      {permission === "default" && !asked && (
        <Button
          size="compact"
          onClick={async () => setAsked(await Notification.requestPermission())}
        >
          Turn on pop-up alerts
        </Button>
      )}

      {items.length === 0 && <p className={styles.text}>No alerts yet.</p>}
      {items.map((n) => (
        <Link key={n.id} href={n.link || "/dashboard"} className={styles.card}>
          <p className={styles.heading}>
            {!n.read && "● "}
            {n.title}
          </p>
          <p className={styles.text}>{n.body}</p>
          <p className={styles.text}>{formatWhen(n.created_at)}</p>
        </Link>
      ))}
    </main>
  );
}
