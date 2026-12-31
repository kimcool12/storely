import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Reveal from "@/components/ui/Reveal/Reveal";
import { formatPrice } from "@/lib/formatPrice";
import { PLAN_PRICES } from "@/lib/plans";
import styles from "./PricingPlans.module.scss";

const plans = [
  {
    id: "free",
    name: "Free",
    blurb: "For traders just getting started.",
    monthly: 0,
    features: [
      "1 store, up to 10 products",
      "A ready-made online shop with search and cart",
      "Orders on WhatsApp, with tracking",
      "Verified badge once you earn it",
      "Storely bar at the top of your shop",
    ],
    cta: "Get started free",
    variant: "secondary",
  },
  {
    id: "pro",
    name: "Pro",
    badge: "Most popular",
    featured: true,
    blurb: "A website that looks like your own.",
    monthly: PLAN_PRICES.pro,
    features: [
      "Up to 3 stores, unlimited products",
      "No Storely bar: your name and logo at the top",
      "Your colours, lettering, layout and banner",
      "Your announcement, about text and social pages",
      "“Powered by Storely” only at the bottom",
    ],
    cta: "Choose Pro",
    href: "/dashboard/billing",
    variant: "primary",
  },
  {
    id: "business",
    name: "Business",
    blurb: "Build your website exactly how you want it.",
    monthly: PLAN_PRICES.business,
    features: [
      "Everything in Pro, with unlimited stores",
      "Website builder: add, move and remove sections",
      "Featured products, galleries, stories and FAQs",
      "Your own loading screen with your logo",
      "Choose how your header is laid out",
    ],
    cta: "Choose Business",
    href: "/dashboard/billing",
    variant: "secondary",
  },
];

// yes, no, or what you get
const compare = [
  ["Stores", "1", "3", "Unlimited"],
  ["Products", "10", "Unlimited", "Unlimited"],
  ["Online shop with search and cart", true, true, true],
  ["WhatsApp orders and tracking", true, true, true],
  ["Your name and logo instead of the Storely bar", false, true, true],
  ["Colours, lettering, layout and banner", false, true, true],
  ["Website builder", false, false, true],
  ["Loading screen", "Storely", "Storely", "Your logo"],
];

function Cell({ value }) {
  if (value === true) {
    return (
      <span role="img" aria-label="Included">
        <Icon name="plan-check" size={18} />
      </span>
    );
  }
  if (value === false) return <span role="img" aria-label="Not included">—</span>;
  return value;
}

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
                  {!free && <span className={styles.per}>for 30 days</span>}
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

      <section className={styles.compare}>
        <h2>Compare plans</h2>
        <div className={styles.scroll}>
          <table>
            <thead>
              <tr>
                <th scope="col">What you get</th>
                {plans.map((plan) => (
                  <th key={plan.id} scope="col">
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compare.map(([label, ...values]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {values.map((value, i) => (
                    <td key={plans[i].id}>
                      <Cell value={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
