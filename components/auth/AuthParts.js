import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./AuthParts.module.scss";

export function AuthPage({ children }) {
  return (
    <main className={styles.page}>
      <aside className={styles.brand}>
        <Logo reversed />
        <div>
          <p className={styles.pitch}>Your WhatsApp, now a real shop</p>
          <ul>
            <li>One link for your products</li>
            <li>Orders arrive with the total worked out</li>
            <li>A Verified badge earned from real deliveries</li>
          </ul>
        </div>
        <p className={styles.small}>Free for your first 10 products.</p>
      </aside>
      <div className={styles.column}>{children}</div>
    </main>
  );
}

export function AuthStep({ children, onSubmit }) {
  if (onSubmit) {
    return (
      <form className={styles.step} onSubmit={onSubmit} noValidate>
        {children}
      </form>
    );
  }
  return <div className={styles.step}>{children}</div>;
}

export function AuthTopBar({ backHref, onBack }) {
  return (
    <div className={styles.topbar}>
      {onBack ? (
        <button
          type="button"
          className={styles.back}
          onClick={onBack}
          aria-label="Go back"
        >
          <Icon name="back" size={24} />
        </button>
      ) : backHref ? (
        <Link href={backHref} className={styles.back} aria-label="Go back">
          <Icon name="back" size={24} />
        </Link>
      ) : null}
      <Logo />
    </div>
  );
}

export function ProgressBar({ step }) {
  return (
    <div className={styles.progress}>
      <div className={styles.bars}>
        <span className={`${styles.bar} ${styles.barOn}`} />
        <span className={`${styles.bar} ${step >= 2 ? styles.barOn : ""}`} />
      </div>
      <p className={styles.stepLabel}>Step {step} of 2</p>
    </div>
  );
}

export function AuthHeading({ title, subtitle, center = false }) {
  return (
    <div className={`${styles.heading} ${center ? styles.center : ""}`}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.subtitle}>{subtitle}</p>
    </div>
  );
}

export function SwitchLink({ text, linkText, href }) {
  return (
    <p className={styles.switch}>
      {text}{" "}
      <Link href={href} className={styles.switchLink}>
        {linkText}
      </Link>
    </p>
  );
}
