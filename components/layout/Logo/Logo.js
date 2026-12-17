import Link from "next/link";
import Image from "next/image";
import styles from "./Logo.module.scss";

export default function Logo({ reversed = false }) {
  return (
    <Link
      href="/"
      className={`${styles.logo} ${reversed ? styles.reversed : ""}`}
    >
      <Image
        src={reversed ? "/icons/logo-mark-reversed.svg" : "/logo-mark.svg"}
        alt=""
        width={32}
        height={32}
      />
      <span className={styles.text}>Storely</span>
    </Link>
  );
}
