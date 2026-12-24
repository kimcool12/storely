import Icon from "@/components/ui/Icon/Icon";
import CountUp from "@/components/ui/CountUp/CountUp";
import styles from "./Trust.module.scss";

const benefits = [
  {
    icon: "shield-benefit",
    title: "Verified seller badge",
    text: "Earned from real, confirmed deliveries. It can’t be bought.",
  },
  {
    icon: "star",
    title: "Reviews from real orders",
    text: "A review needs a delivered order and the buyer’s own confirmation.",
  },
  {
    icon: "chart",
    title: "Numbers from real orders",
    text: "Orders, rating and on-time delivery are counted by Storely, not typed in.",
  },
];

export default function Trust() {
  return (
    <section id="trust" className={styles.section}>
      <p className={styles.eyebrow}>TRUST</p>
      <h2 className={styles.heading}>Why buyers trust a verified store</h2>
      <p className={styles.text}>
        On Storely, trust is earned from real deliveries, so buyers know who
        they are ordering from.
      </p>

      <div className={styles.card} aria-label="Example store">
        <div className={styles.cardHeader}>
          <div className={styles.avatar}>T</div>
          <div className={styles.shop}>
            <span className={styles.shopName}>Tunde’s Gadgets (example)</span>
            <span className={styles.badge}>
              <Icon name="check-badge" size={12} />
              Verified seller
            </span>
          </div>
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>
              <CountUp to={142} />
            </span>
            <span className={styles.statLabel}>Orders</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>
              <CountUp to={4.7} decimals={1} /> / 5
            </span>
            <span className={styles.statLabel}>Rating</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>
              <CountUp to={98} suffix="%" />
            </span>
            <span className={styles.statLabel}>On time</span>
          </div>
        </div>

        <div className={styles.review}>
          <div className={styles.reviewTop}>
            <span className={styles.reviewer}>Chioma O.</span>
            <span className={styles.tag}>
              <Icon name="check-tag" size={11} />
              Verified purchase
            </span>
          </div>
          <p className={styles.reviewText}>
            Delivered the same day and I paid on delivery. Exactly as pictured.
          </p>
        </div>
      </div>

      {benefits.map((benefit) => (
        <div key={benefit.title} className={styles.benefit}>
          <div className={styles.iconTile}>
            <Icon name={benefit.icon} size={22} />
          </div>
          <div className={styles.benefitText}>
            <h3 className={styles.benefitTitle}>{benefit.title}</h3>
            <p className={styles.benefitDescription}>{benefit.text}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
