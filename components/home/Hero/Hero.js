import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./Hero.module.scss";

const headlineLines = [
  "Turn your WhatsApp",
  "customers into a real",
  "online store",
];

export default function Hero() {
  return (
    <section className={styles.hero}>
      <span className={styles.pill}>Built for traders</span>

      <h1 className={styles.headline}>
        {headlineLines.map((line, index) => (
          <span key={line} className={styles.lineMask}>
            <span className={styles.line} style={{ "--i": index }}>
              {line}{" "}
            </span>
          </span>
        ))}
      </h1>

      <p className={styles.text}>
        Create a mini-store in minutes, share one link, and get orders straight
        to your WhatsApp.
      </p>

      <div className={styles.buttons}>
        <Button href="/signup" size="large" full>
          Create your store
        </Button>
        <Button href="/#how-it-works" size="large" variant="secondary" full>
          See how it works
        </Button>
      </div>

      <div className={styles.proof}>
        <Icon name="check-proof" size={16} />
        <span>Free to start · Pay on delivery · No app to install</span>
      </div>

      <div className={styles.visual} aria-hidden="true">
        <div className={styles.phone}>
          <div className={styles.mockHeader}>
            <div className={styles.mockAvatar}>T</div>
            <div className={styles.mockName}>
              <span className={styles.mockShop}>Tunde’s Gadgets</span>
              <span className={styles.mockBadge}>
                <Icon name="check-mock" size={9} />
                Verified
              </span>
            </div>
          </div>

          <div className={styles.mockProducts}>
            <div className={styles.mockProduct}>
              <div className={styles.mockPhoto} />
              <span className={styles.mockProductName}>Power Bank</span>
              <span className={styles.mockPrice}>₦15,000</span>
            </div>
            <div className={styles.mockProduct}>
              <div className={styles.mockPhoto} />
              <span className={styles.mockProductName}>Phone Case</span>
              <span className={styles.mockPrice}>₦2,500</span>
            </div>
          </div>

          <div className={styles.mockButton}>Order on WhatsApp</div>
        </div>

        <div className={`${styles.floating} ${styles.verifiedCard}`}>
          <Icon name="shield-verified" size={22} />
          <div className={styles.floatingText}>
            <span className={styles.floatingTitle}>Verified seller</span>
            <span className={styles.floatingSub}>142 orders delivered</span>
          </div>
        </div>

        <div className={`${styles.floating} ${styles.orderCard}`}>
          <Icon name="dot-order" size={10} />
          <div className={styles.floatingText}>
            <span className={styles.floatingTitle}>New order</span>
            <span className={styles.floatingSub}>2 items · ₦17,500</span>
          </div>
        </div>
      </div>
    </section>
  );
}
