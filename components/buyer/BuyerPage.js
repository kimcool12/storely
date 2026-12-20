import styles from "./BuyerPage.module.scss";

export default function BuyerPage({ children }) {
  return <main className={styles.page}>{children}</main>;
}
