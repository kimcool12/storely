import Link from "next/link";
import { PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./Plans.module.scss";

const plans = [
  ["free", "1 store, up to 10 products"],
  ["pro", "3 stores, unlimited products, a website in your own name and colours"],
  ["business", "Unlimited stores, the website builder and your own loading screen"],
];

export default function Plans() {
  return (
    <section className={styles.section}>
      <div className={styles.inner}>
        <h2 className={styles.title}>Start free. Pay when you grow.</h2>
        <div className={styles.grid}>
          {plans.map(([id, text]) => (
            <Link key={id} href="/pricing" className={`${styles.card} ${styles[id]}`}>
              <h3>{PLAN_NAMES[id]}</h3>
              <p className={styles.price}>
                {formatPrice(PLAN_PRICES[id])}
                <small>{id === "free" ? "for as long as you like" : "for 30 days"}</small>
              </p>
              <p>{text}</p>
              <span className={styles.more}>See what’s included</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
