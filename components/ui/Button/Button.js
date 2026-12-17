import Link from "next/link";
import styles from "./Button.module.scss";

export default function Button({
  children,
  href,
  variant = "primary",
  size = "medium",
  full = false,
}) {
  const classes = [
    styles.button,
    styles[variant],
    styles[size],
    full ? styles.full : "",
  ].join(" ");

  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}
