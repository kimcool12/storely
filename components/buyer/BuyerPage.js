import styles from "./BuyerPage.module.scss";

export default function BuyerPage({ children, wide = false }) {
  return (
    <main className={`${styles.page} ${wide ? styles.wide : ""}`}>
      {children}
    </main>
  );
}
