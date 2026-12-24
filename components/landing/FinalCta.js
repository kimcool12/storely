import Link from "next/link";
import styles from "./FinalCta.module.scss";

export default function FinalCta() {
  return (
    <section className={styles.section}>
      <div className={styles.panel}>
        <h2 className={styles.title}>Your next order can arrive as a list, not a long chat</h2>
        <p>Set up takes a name, a link and your WhatsApp number.</p>
        <Link href="/signup" className={styles.button}>
          Create your store
        </Link>
      </div>
    </section>
  );
}
