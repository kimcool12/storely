import styles from "./admin.module.scss";

const GOOD = ["paid", "active", "visible", "pro", "business", "waiting"];
const BAD = ["failed", "suspended", "hidden"];

export default function Pill({ children }) {
  const word = String(children).toLowerCase();
  const tone = GOOD.includes(word) ? styles.good : BAD.includes(word) ? styles.bad : "";
  return <span className={`${styles.pill} ${tone}`}>{children}</span>;
}
