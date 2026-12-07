import Link from "next/link";
import styles from "./Button.module.scss";
export default function Button({ children, href }) {
  return (
    <Link href={href} className={styles.button}>
      {children}
    </Link>
  );
}
