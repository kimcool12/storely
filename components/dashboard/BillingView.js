"use client";
import { useState } from "react";
import Button from "@/components/ui/Button/Button";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/formatPrice";
import { formatDate } from "@/lib/reviews";
import { PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import styles from "./Panel.module.scss";

export default function BillingView({ user, payments }) {
  const [plan, setPlan] = useState(
    user.stored_plan === "business" ? "business" : "pro",
  );
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { checkout_url } = await api("/billing/checkout", {
        method: "POST",
        body: { plan, months },
      });
      window.location.assign(checkout_url);
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  const switching = user.plan !== "free" && user.plan !== plan;

  return (
    <main className={styles.page}>
      <Button href="/dashboard/profile" variant="secondary" size="compact">
        Back to profile
      </Button>
      <h1 className={styles.title}>Plan and payments</h1>
      <p className={styles.text}>
        You’re on the {PLAN_NAMES[user.plan]} plan
        {user.plan !== "free" && user.plan_expires_at
          ? ` until ${formatDate(user.plan_expires_at)}.`
          : "."}
      </p>

      <form className={styles.card} onSubmit={pay}>
        <label className={styles.field}>
          Plan
          <select value={plan} onChange={(e) => setPlan(e.target.value)}>
            {["pro", "business"].map((id) => (
              <option key={id} value={id}>
                {PLAN_NAMES[id]} · {formatPrice(PLAN_PRICES[id])} a month
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Pay for
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          >
            {[1, 3, 6, 12].map((n) => (
              <option key={n} value={n}>
                {n * 30} days
              </option>
            ))}
          </select>
        </label>
        {switching && (
          <p className={styles.text}>
            Changing plan starts today. Time left on your current plan is not
            carried over.
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="large" full disabled={busy}>
          {busy
            ? "Opening payment..."
            : `Pay ${formatPrice(PLAN_PRICES[plan] * months)}`}
        </Button>
        <p className={styles.text}>
          Bank transfer or card, handled by Bachs. Nothing renews on its own.
        </p>
      </form>

      {payments.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.heading}>Payments</h2>
          {payments.map((p) => (
            <p key={p.created_at} className={styles.row}>
              <span>
                {PLAN_NAMES[p.plan]} · {formatDate(p.created_at)}
              </span>
              <span>
                {formatPrice(p.amount)} · {p.status}
              </span>
            </p>
          ))}
          <p className={styles.text}>
            A payment can take a few minutes to show as paid. Reload to check.
          </p>
        </section>
      )}
    </main>
  );
}
