"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import OrderCard from "@/components/dashboard/OrderCard";
import { createClient } from "@/lib/supabase/client";
import styles from "./page.module.scss";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";

const SITE = "storely.com";

export default function DashboardView({
  sellerName,
  stores,
  initialOrders,
  deliveredTotal,
  rating,
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [orders, setOrders] = useState(initialOrders);
  const [deliveredDelta, setDeliveredDelta] = useState(0);
  const [filter, setFilter] = useState("all");
  const [linkSlug, setLinkSlug] = useState(stores[0]?.slug ?? "");
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState("");
  const switcherRef = useRef(null);

  const firstName = sellerName.split(" ")[0];
  const linkStore = stores.find((s) => s.slug === linkSlug);

  const newCount = orders.filter((o) => o.status === "new").length;
  const deliveredCount = deliveredTotal + deliveredDelta;

  const visibleOrders =
    filter === "all" ? orders : orders.filter((o) => o.storeSlug === filter);

  const storeName = (slug) => stores.find((s) => s.slug === slug)?.name;

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e) {
      if (!switcherRef.current?.contains(e.target)) setMenuOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function setStatus(id, status) {
    const previous = orders;
    setActionError("");
    setOrders((current) =>
      current.map((o) => (o.id === id ? { ...o, status } : o)),
    );
    if (status === "delivered") setDeliveredDelta((d) => d + 1);

    const { error } = await supabase
      .from("orders")
      .update({
        status,
        delivered_at: status === "delivered" ? new Date().toISOString() : null,
      })
      .eq("id", id);

    if (error) {
      setOrders(previous);
      if (status === "delivered") setDeliveredDelta((d) => d - 1);
      setActionError(
        isNetworkError(error)
          ? NETWORK_MESSAGE
          : "Couldn’t update the order. Please try again.",
      );
    }
    setActionError(
      isNetworkError(error)
        ? NETWORK_MESSAGE
        : "Couldn’t update the order. Please try again.",
    );
  }

  async function copyLink() {
    if (!linkStore) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/store/${linkStore.slug}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function shareLink() {
    if (!linkStore) return;
    const url = `${window.location.origin}/store/${linkStore.slug}`;
    const text = `Shop at ${linkStore.name} on Storely`;
    if (navigator.share) {
      try {
        await navigator.share({ title: linkStore.name, text, url });
      } catch {}
      return;
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className={styles.header}>
        <div className={styles.avatar}>{firstName[0]?.toUpperCase()}</div>
        <div className={styles.greeting}>
          <h1 className={styles.hello}>Hi, {firstName}</h1>
          <p className={styles.count}>
            You have {stores.length} {stores.length === 1 ? "store" : "stores"}
          </p>
        </div>
        <Button href="/signup" size="compact" variant="secondary">
          + New store
        </Button>
      </header>

      {linkStore ? (
        <section className={styles.linkCard}>
          <div className={styles.linkTop}>
            <p className={styles.linkLabel}>Store link</p>

            <div className={styles.switcher} ref={switcherRef}>
              <button
                type="button"
                className={styles.switcherButton}
                onClick={() => setMenuOpen(!menuOpen)}
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
              >
                <span>
                  {linkStore.name}
                  {!linkStore.active && " (paused)"}
                </span>
                <span
                  className={`${styles.chevron} ${menuOpen ? styles.chevronOpen : ""}`}
                >
                  <Icon name="down" size={14} />
                </span>
              </button>

              <ul
                className={`${styles.menu} ${menuOpen ? styles.menuOpen : ""}`}
                role="listbox"
              >
                {stores.map((s) => (
                  <li key={s.slug}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={s.slug === linkSlug}
                      className={`${styles.menuItem} ${s.slug === linkSlug ? styles.menuItemActive : ""}`}
                      onClick={() => {
                        setLinkSlug(s.slug);
                        setMenuOpen(false);
                      }}
                    >
                      {s.name}
                      {!s.active && " (paused)"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className={styles.link}>
            {SITE}/store/{linkStore.slug}
          </p>

          {linkStore.active ? (
            <div className={styles.linkActions}>
              <Button size="compact" onClick={copyLink}>
                {copied ? "Copied" : "Copy link"}
              </Button>
              <Button size="compact" variant="secondary" onClick={shareLink}>
                Share
              </Button>
            </div>
          ) : (
            <>
              <p className={styles.paused}>
                This store is paused, so its link is switched off. Upgrade your
                plan to turn it back on. Nothing is deleted.
              </p>
              <div className={styles.linkActions}>
                <Button href="/pricing" size="compact">
                  See plans
                </Button>
              </div>
            </>
          )}
        </section>
      ) : (
        <section className={styles.linkCard}>
          <p className={styles.linkLabel}>No store yet</p>
          <p className={styles.link}>Create your first store to get a link.</p>
          <div className={styles.linkActions}>
            <Button href="/signup" size="compact">
              Create my store
            </Button>
          </div>
        </section>
      )}

      <p className={styles.caption}>Across all your stores</p>
      <div className={styles.stats}>
        <div className={`${styles.stat} ${styles.statNew}`}>
          <p className={styles.statValue}>{newCount}</p>
          <p className={styles.statLabel}>New orders</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statValue}>{deliveredCount}</p>
          <p className={styles.statLabel}>Delivered</p>
        </div>
        <div className={styles.stat}>
          <p className={styles.statValue}>{rating ? `${rating} / 5` : "New"}</p>
          <p className={styles.statLabel}>Rating</p>
        </div>
      </div>

      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Recent orders</h2>
        <Link href="/dashboard/orders" className={styles.viewAll}>
          View all
        </Link>
      </div>

      {stores.length > 1 && (
        <div
          className={styles.filter}
          role="radiogroup"
          aria-label="Filter orders"
        >
          {[{ slug: "all", name: "All stores" }, ...stores].map((s) => (
            <button
              key={s.slug}
              type="button"
              role="radio"
              aria-checked={filter === s.slug}
              onClick={() => setFilter(s.slug)}
              className={`${styles.chip} ${filter === s.slug ? styles.chipActive : ""}`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {actionError && (
        <p className={styles.actionError} role="alert">
          {actionError}
        </p>
      )}

      <div className={styles.orders}>
        {visibleOrders.length === 0 ? (
          <p className={styles.empty}>
            No orders yet. Share your store link to get your first one.
          </p>
        ) : (
          visibleOrders.map((order, index) => (
            <OrderCard
              key={`${filter}-${order.id}`}
              order={order}
              index={index}
              storeName={storeName(order.storeSlug)}
              onConfirm={() => setStatus(order.id, "confirmed")}
              onDeliver={() => setStatus(order.id, "delivered")}
            />
          ))
        )}
      </div>

      {/* <button type="button" className={styles.logout} onClick={logOut}>
        Log out
      </button> */}
    </>
  );
}
