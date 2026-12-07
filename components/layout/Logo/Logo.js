import Link from "next/link";
import styles from "./Logo.module.scss";
import Image from "next/image";

export default function Logo() {
  return (
    <Link href="/" className={styles.logo}>
      <Image src="/logo-mark.svg" alt="Storely logo" width={32} height={32} />
      <span className={styles.text}>Storely</span>
    </Link>
  );
}
