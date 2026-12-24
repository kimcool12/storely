import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import ProductArt from "@/components/landing/ProductArt";
import styles from "./Hero.module.scss";

// One order, told in the order it happens. --at is when each part appears.
const chat = [
  { from: "buyer", text: "shop tundes-gadgets", at: 0.5 },
  { from: "bot", text: "Welcome to Tunde’s Gadgets. What would you like today?", at: 1.3 },
  { from: "buyer", text: "Power bank, please", at: 2.3 },
  { from: "bot", text: "₦15,000 plus ₦1,500 delivery. Total ₦16,500. Confirm?", at: 3.1 },
  { from: "buyer", text: "Confirm order", at: 4.1 },
];

export default function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 className={styles.title}>Your WhatsApp, now a real shop</h1>
          <p className={styles.lead}>
            Put your products on one link. Buyers choose, and the order reaches
            your WhatsApp as a neat list with the total already worked out.
          </p>
          <div className={styles.buttons}>
            <Link href="/signup" className={styles.primary}>
              Create your store
            </Link>
            <Link href="/#how-it-works" className={styles.ghost}>
              See how it works
            </Link>
          </div>
          <p className={styles.note}>
            Free for your first 10 products. No app to install.
          </p>
        </div>

        <div
          className={styles.stage}
          role="img"
          aria-label="Example: a buyer orders a power bank in WhatsApp, and the seller sees the new order"
        >
          <div className={styles.shop}>
            <div className={styles.shopBar}>
              <span className={styles.avatar}>T</span>
              <span className={styles.shopName}>Tunde’s Gadgets</span>
              <span className={styles.badge}>
                <Icon name="check-mock" size={10} />
                Verified
              </span>
            </div>
            <div className={styles.products}>
              {[
                ["powerbank", "Power bank", "₦15,000"],
                ["headphones", "Headphones", "₦22,000"],
                ["case", "Phone case", "₦2,500"],
                ["speaker", "Speaker", "₦18,500"],
              ].map(([art, name, price]) => (
                <div key={art} className={styles.product}>
                  <ProductArt kind={art} />
                  <span>{name}</span>
                  <strong>{price}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.phone}>
            <div className={styles.phoneBar}>
              <span className={styles.avatar}>S</span>
              <span>Storely</span>
            </div>
            <div className={styles.thread}>
              {chat.map((line) => (
                <p
                  key={line.text}
                  className={line.from === "buyer" ? styles.mine : styles.theirs}
                  style={{ "--at": `${line.at}s` }}
                >
                  {line.text}
                </p>
              ))}
            </div>
          </div>

          <div className={styles.alert}>
            <span className={styles.dot} />
            <span>
              <strong>New order #1042</strong>
              <small>Power bank, ₦16,500</small>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
