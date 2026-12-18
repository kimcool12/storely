"use client";
import { useState } from "react";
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
      "Basic order list",
      "Basic trust badge",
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
      "Order tracking and customer list",
      "Verified badge and fake-buyer flags",
      "Order confirmation messages",
    ],
    cta: "Choose Pro",
    variant: "primary",
  },
  {
    id: "business",
    name: "Business",
    blurb: "For traders running many stores.",
    monthly: 5000,
    features: [
      "Unlimited stores",
      "Unlimited products",
      "Everything in Pro",
      "Update your store by WhatsApp message (coming soon)",
    ],
    cta: "Choose Business",
    variant: "secondary",
  },
];

export default function PricingPlans() {
  const [billing, setBilling] = useState("monthly");
  const yearly = billing === "yearly";

  return (
    <>
      <section className={styles.toggleSection}>
        <div
          className={`${styles.toggle} ${yearly ? styles.toggleYearly : ""}`}
          role="radiogroup"
          aria-label="Billing period"
        >
          <span className={styles.thumb} aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={!yearly}
            className={`${styles.toggleButton} ${!yearly ? styles.toggleActive : ""}`}
            onClick={() => setBilling("monthly")}
          >
            Monthly
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={yearly}
            className={`${styles.toggleButton} ${yearly ? styles.toggleActive : ""}`}
            onClick={() => setBilling("yearly")}
          >
            Yearly
          </button>
        </div>
      </section>

      <section className={styles.plans}>
        {plans.map((plan, index) => {
          const free = plan.monthly === 0;
          const amount = yearly ? plan.monthly * 12 : plan.monthly;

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
                  <span
                    key={free ? "free" : billing}
                    className={`${styles.amount} ${free ? "" : styles.amountIn}`}
                  >
                    {formatPrice(amount)}
                  </span>
                  {!free && (
                    <span className={styles.per}>
                      {yearly ? "/ year" : "/ month"}
                    </span>
                  )}
                </div>

                <p className={styles.note}>
                  {free
                    ? "Free to start"
                    : yearly
                      ? `${formatPrice(plan.monthly)} × 12 months`
                      : "Billed monthly"}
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

                <Button href="/signup" size="large" variant={plan.variant} full>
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
