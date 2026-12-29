"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/formatPrice";
import { PLAN_NAMES, PLAN_PRICES, STORE_LIMITS } from "@/lib/plans";
import styles from "./ProfileView.module.scss";

function SettingsRow({ icon, label, value, href }) {
  const content = (
    <>
      <Icon name={icon} size={20} />
      <span className={styles.rowLabel}>{label}</span>
      {value && <span className={styles.rowValue}>{value}</span>}
      {href && <Icon name="chev" size={18} />}
    </>
  );

  return href ? (
    <Link href={href} className={styles.settingsRow}>
      {content}
    </Link>
  ) : (
    <div className={`${styles.settingsRow} ${styles.rowMuted}`}>{content}</div>
  );
}

export default function ProfileView({
  name,
  email,
  phone,
  admin = false,
  plan,
  storedPlan,
  expired,
  endsOn,
  stores,
}) {
  const router = useRouter();

  const limit = STORE_LIMITS[plan];
  const finite = Number.isFinite(limit);
  const percent = finite ? Math.min(100, (stores.length / limit) * 100) : 100;
  const price = PLAN_PRICES[storedPlan];

  let planLine = "Free to start";
  if (price > 0) {
    planLine = `${formatPrice(price)} / month`;
    if (endsOn) planLine += ` · ${expired ? "Ended" : "Ends"} ${endsOn}`;
  }

  async function logOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
  }

  return (
    <div className={styles.board}>
      <h1 className={styles.title}>Profile</h1>

      <section className={styles.card}>
        <div className={styles.top}>
          <div className={styles.avatar}>{name[0]?.toUpperCase()}</div>
          <div className={styles.identity}>
            <p className={styles.name}>{name}</p>
            {phone && <p className={styles.meta}>{phone}</p>}
            <p className={styles.meta}>{email}</p>
          </div>
        </div>
        <Button
          href="/dashboard/profile/edit"
          size="large"
          variant="secondary"
          full
        >
          Edit profile
        </Button>
      </section>

      <section className={styles.planCard}>
        <div className={styles.planTop}>
          <div className={styles.planText}>
            <p className={styles.planName}>{PLAN_NAMES[storedPlan]} plan</p>
            <p className={styles.planLine}>{planLine}</p>
          </div>
          <span
            className={`${styles.pill} ${expired ? styles.pillWarn : styles.pillOk}`}
          >
            {expired ? "Expired" : "Active"}
          </span>
        </div>

        <div className={styles.usageLabel}>
          <span className={styles.usageName}>Stores used</span>
          <span className={styles.usageValue}>
            {finite ? `${stores.length} of ${limit}` : stores.length}
          </span>
        </div>
        <div className={styles.bar}>
          <div className={styles.barFill} style={{ width: `${percent}%` }} />
        </div>

        <div className={styles.planActions}>
          <Button href="/dashboard/billing" size="compact">
            Manage plan
          </Button>
          <Button href="/pricing" size="compact" variant="secondary">
            View pricing
          </Button>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>My stores</h2>
          <Link href="/signup" className={styles.addStore}>
            + Add store
          </Link>
        </div>

        {stores.length === 0 ? (
          <p className={styles.empty}>You don’t have a store yet.</p>
        ) : (
          <div className={styles.storeList}>
            {stores.map((s) => (
              <Link
                key={s.slug}
                href={`/dashboard/profile/store/${s.slug}`}
                className={styles.storeRow}
              >
                <div className={styles.storeAvatar}>
                  {s.name[0]?.toUpperCase()}
                </div>
                <div className={styles.storeInfo}>
                  <p className={styles.storeName}>{s.name}</p>
                  <p className={styles.storeLink}>storely.com/store/{s.slug}</p>
                  <span
                    className={`${styles.pill} ${
                      !s.active
                        ? styles.pillWarn
                        : s.verified
                          ? styles.pillOk
                          : styles.pillWarn
                    }`}
                  >
                    {s.suspended
                      ? "Suspended"
                      : !s.active
                        ? "Paused"
                      : s.verified
                        ? "Verified"
                        : "Not verified yet"}
                  </span>
                </div>
                <Icon name="chev" size={18} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className={styles.settings}>
        <SettingsRow
          icon="phone"
          label="WhatsApp number for orders"
          value={phone}
          href={
            stores[0] ? `/dashboard/profile/store/${stores[0].slug}` : undefined
          }
        />
        <SettingsRow
          icon="person"
          label="Personal details"
          href="/dashboard/profile/edit"
        />
        <SettingsRow icon="help" label="Reviews" href="/dashboard/reviews" />
        <SettingsRow icon="bell" label="Alerts" href="/dashboard/alerts" />
      </section>

      {admin && (
        <Link href="/admin" className={styles.logout}>
          Open the admin console
        </Link>
      )}
      <button type="button" className={styles.logout} onClick={logOut}>
        <Icon name="logout" size={18} />
        Log out
      </button>
    </div>
  );
}
