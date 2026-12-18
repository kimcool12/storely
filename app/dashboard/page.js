"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import OrderCard from "@/components/dashboard/OrderCard";
import { seller, sellerStores, initialOrders } from "@/data/dashboard";
import styles from "./page.module.scss";

const SITE = "storely.com";

export default function DashboardPage() {
  const [orders, setOrders] = useState(initialOrders);
  const [filter, setFilter] = useState("all");
  const [linkSlug, setLinkSlug] = useState(sellerStores[0].slug);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const switcherRef = useRef(null);

  const firstName = seller.name.split(" ")[0];
  const linkStore = sellerStores.find((s) => s.slug === linkSlug);

  const newCount = orders.filter((o) => o.status === "new").length;
  const deliveredCount =
    sellerStores.reduce((sum, s) => sum + s.deliveredBefore, 0) +
    orders.filter((o) => o.status === "delivered").length;

  const visibleOrders =
    filter === "all" ? orders : orders.filter((o) => o.storeSlug === filter);

  const storeName = (slug) => sellerStores.find((s) => s.slug === slug)?.name;

  // close the store menu on outside click or Escape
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

  function setStatus(id, status) {
    // Supabase will save this later
    setOrders((current) =>
      current.map((o) => (o.id === id ? { ...o, status } : o)),
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/store/${linkStore.slug}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function shareLink() {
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

  return (
    <>
      <header className={styles.header}>
        <div className={styles.avatar}>{firstName[0]}</div>
        <div className={styles.greeting}>
          <h1 className={styles.hello}>Hi, {firstName}</h1>
          <p className={styles.count}>
            You have {sellerStores.length}{" "}
            {sellerStores.length === 1 ? "store" : "stores"}
          </p>
        </div>
        <Button href="/dashboard/new-store" size="compact" variant="secondary">
          + New store
        </Button>
      </header>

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
              <span>{linkStore.name}</span>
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
              {sellerStores.map((s) => (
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
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className={styles.link}>
          {SITE}/store/{linkStore.slug}
        </p>

        <div className={styles.linkActions}>
          <Button size="compact" onClick={copyLink}>
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button size="compact" variant="secondary" onClick={shareLink}>
            Share
          </Button>
        </div>
      </section>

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
          <p className={styles.statValue}>{seller.rating} / 5</p>
          <p className={styles.statLabel}>Rating</p>
        </div>
      </div>

      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Recent orders</h2>
        <Link href="/dashboard/orders" className={styles.viewAll}>
          View all
        </Link>
      </div>

      <div
        className={styles.filter}
        role="radiogroup"
        aria-label="Filter orders"
      >
        {[{ slug: "all", name: "All stores" }, ...sellerStores].map((s) => (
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

      <div className={styles.orders}>
        {visibleOrders.length === 0 ? (
          <p className={styles.empty}>No orders for this store yet.</p>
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
    </>
  );
}
