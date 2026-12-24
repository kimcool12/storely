import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Reveal from "@/components/ui/Reveal/Reveal";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./PricingPlans.module.scss";

const plans = [
  {
    id: "free",
    name: "Free",
    blurb: "For traders just getting started.",
    monthly: 0,
    features: [
      "1 store",
      "Up to 10 products",
      "WhatsApp order button",
      "Order list and tracking",
      "Verified badge once you earn it",
    ],
    cta: "Get started free",
    variant: "secondary",
  },
  {
    id: "pro",
    name: "Pro",
    badge: "Most popular",
    featured: true,
    blurb: "For growing traders with a few stores.",
    monthly: 3000,
    features: [
      "Up to 3 stores",
      "Unlimited products",
      "Your logo and brand colour",
    ],
    cta: "Choose Pro",
    href: "/dashboard/billing",
    variant: "primary",
  },
  {
    id: "business",
    name: "Business",
    blurb: "For traders running many stores.",
    monthly: 5000,
    features: ["Unlimited stores", "Unlimited products", "Everything in Pro"],
    cta: "Choose Business",
    href: "/dashboard/billing",
    variant: "secondary",
  },
];

export default function PricingPlans() {
  return (
    <>
      <section className={styles.plans}>
        {plans.map((plan, index) => {
          const free = plan.monthly === 0;

          return (
            <Reveal key={plan.id} delay={index * 100}>
              <article
                className={`${styles.card} ${plan.featured ? styles.featured : ""}`}
              >
                <div className={styles.top}>
                  <h2 className={styles.name}>{plan.name}</h2>
                  {plan.badge && (
                    <span className={styles.badge}>{plan.badge}</span>
                  )}
                </div>

                <p className={styles.blurb}>{plan.blurb}</p>

                <div className={styles.price}>
                  <span className={styles.amount}>
                    {formatPrice(plan.monthly)}
                  </span>
                  {!free && <span className={styles.per}>/ month</span>}
                </div>

                <p className={styles.note}>
                  {free ? "Free to start" : "Pay by bank transfer or card"}
                </p>

                <div className={styles.divider} />

                <ul className={styles.features}>
                  {plan.features.map((feature) => (
                    <li key={feature} className={styles.feature}>
                      <Icon name="plan-check" size={18} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  href={plan.href ?? "/signup"}
                  size="large"
                  variant={plan.variant}
                  full
                >
                  {plan.cta}
                </Button>
              </article>
            </Reveal>
          );
        })}
      </section>
    </>
  );
}
