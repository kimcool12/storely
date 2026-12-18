import Navbar from "@/components/layout/Navbar/Navbar";
import Footer from "@/components/layout/Footer/Footer";
import PricingPlans from "@/components/pricing/PricingPlans";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./page.module.scss";

export const metadata = {
  title: "Pricing | Storely",
  description: "Simple pricing for every trader. Start free.",
};

const included = [
  "Your own store link",
  "Orders straight to your WhatsApp",
  "Pay on delivery",
];

export default function PricingPage() {
  return (
    <main>
      <Navbar />

      <section className={styles.header}>
        <p className={styles.eyebrow}>PRICING</p>
        <h1 className={styles.title}>Simple pricing for every trader</h1>
        <p className={styles.subtitle}>
          Start free. Upgrade when your business grows.
        </p>
      </section>

      <PricingPlans />

      <section className={styles.included}>
        <div className={styles.includedCard}>
          <h2 className={styles.includedTitle}>Every plan includes</h2>
          {included.map((item) => (
            <div key={item} className={styles.item}>
              <Icon name="plan-check" size={18} />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </main>
  );
}
