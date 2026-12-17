import Reveal from "@/components/ui/Reveal/Reveal";
import styles from "./HowItWorks.module.scss";

const steps = [
  {
    title: "Create your store",
    text: "Add your products, prices and WhatsApp number from your phone.",
  },
  {
    title: "Share your link",
    text: "Post one link on WhatsApp Status, Instagram, X or Telegram.",
  },
  {
    title: "Get orders on WhatsApp",
    text: "Buyers pick items, and the order arrives as a ready list with the total.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className={styles.section}>
      <p className={styles.eyebrow}>HOW IT WORKS</p>
      <h2 className={styles.heading}>Your store in 3 simple steps</h2>

      {steps.map((step, index) => (
        <Reveal key={step.title} delay={index * 120}>
          <div className={styles.step}>
            <div className={styles.number}>{index + 1}</div>
            <div className={styles.stepText}>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepDescription}>{step.text}</p>
            </div>
          </div>
        </Reveal>
      ))}
    </section>
  );
}
