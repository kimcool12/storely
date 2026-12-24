"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon/Icon";
import { api } from "@/lib/api";
import styles from "./Panel.module.scss";

const EVERY_MS = 20000;

// Checks for new orders and reviews while the dashboard is open.
export default function AlertBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const newest = useRef(null);

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.hidden) return;
      try {
        const { items, unread: count } = await api("/notifications");
        if (stopped) return;
        setUnread(count);
        const latest = items?.[0];
        if (newest.current !== null && latest && latest.id > newest.current) {
          if (window.Notification?.permission === "granted") {
            try {
              new Notification(latest.title, { body: latest.body });
            } catch {} // some phones only allow this from a service worker
          }
          router.refresh();
        }
        newest.current = latest?.id ?? 0;
      } catch {} // a missed check is retried on the next tick
    }
    check();
    const timer = setInterval(check, EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [router, pathname]);

  if (pathname !== "/dashboard") return null;
  return (
    <Link
      href="/dashboard/alerts"
      className={styles.bell}
      aria-label={`Alerts, ${unread} unread`}
    >
      <Icon name="bell" size={22} />
      {unread > 0 && <span className={styles.count}>{unread}</span>}
    </Link>
  );
}
