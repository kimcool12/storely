import CountUp from "@/components/ui/CountUp/CountUp";
import Reveal from "@/components/ui/Reveal/Reveal";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./TrustRules.module.scss";

// The same numbers the server checks before it gives a store the badge.
const rules = [
  { to: 10, label: "deliveries confirmed by buyers" },
  { to: 5, label: "different buyers" },
  { to: 5, label: "reviews from those orders" },
  { to: 4, decimals: 1, label: "star average or better" },
  { to: 80, suffix: "%", label: "delivered within 3 days" },
];

export default function TrustRules() {
  return (
    <section id="trust" className={styles.section}>
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 className={styles.title}>A badge nobody can buy</h2>
          <p className={styles.lead}>
            Buyers have been burnt before. So a store is only marked Verified
            after real orders prove it, and Storely does the counting.
          </p>
        </div>

        <ul className={styles.rules}>
          {rules.map((rule) => (
            <li key={rule.label}>
              <strong>
                <CountUp to={rule.to} decimals={rule.decimals} suffix={rule.suffix} />
              </strong>
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>

        <Reveal>
          <p className={styles.note}>
            <Icon name="shield-verified" size={22} />
            Only a buyer who confirms a delivery can review it, once. Sellers can
            reply, but can’t write or remove reviews.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
