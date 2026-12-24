import Reveal from "@/components/ui/Reveal/Reveal";
import BrandPlayground from "@/components/landing/BrandPlayground";
import styles from "./Features.module.scss";

export default function Features() {
  return (
    <section id="features" className={styles.section}>
      <div className={styles.inner}>
        <h2 className={styles.title}>Everything a busy trader needs, in one place</h2>

        <div className={styles.grid}>
          <article className={`${styles.card} ${styles.wide} ${styles.brand}`}>
            <div className={styles.copy}>
              <h3>Make it yours</h3>
              <p>
                Your logo, your colour and your greeting on Pro and Business.
                Try a colour.
              </p>
            </div>
            <BrandPlayground />
          </article>

          <article className={`${styles.card} ${styles.chat}`}>
            <div className={styles.copy}>
              <h3>Orders inside WhatsApp</h3>
              <p>Buyers can browse and order by chatting, then open the web store any time.</p>
            </div>
            <div className={styles.bubbles} aria-hidden="true">
              <p>Here are our shirts</p>
              <p>1. Ankara shirt, ₦8,500</p>
              <p className={styles.reply}>Add 2</p>
            </div>
          </article>

          <article className={`${styles.card} ${styles.alerts}`}>
            <div className={styles.copy}>
              <h3>Never miss an order</h3>
              <p>Alerts in your dashboard and by email when orders and reviews arrive.</p>
            </div>
            <ul className={styles.stack} aria-hidden="true">
              <li>New order #1042</li>
              <li>Order #1041 received</li>
              <li>New 5-star review</li>
            </ul>
          </article>

          <article className={`${styles.card} ${styles.wide} ${styles.pay}`}>
            <div className={styles.copy}>
              <h3>Get paid your way</h3>
              <p>
                Buyers pay you directly: cash on delivery, or a bank transfer to
                the account you send them. Storely takes no cut of your sales.
              </p>
            </div>
            <div className={styles.choices} aria-hidden="true">
              <span className={styles.chosen}>Pay on delivery</span>
              <span>Pay before delivery</span>
            </div>
          </article>
        </div>
      </div>
      <Reveal>
        <p className={styles.after}>
          Plus delivery fees, order tracking for buyers, review replies and share
          tools.
        </p>
      </Reveal>
    </section>
  );
}
