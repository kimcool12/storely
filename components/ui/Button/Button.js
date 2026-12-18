import Link from "next/link";
import styles from "./Button.module.scss";

export default function Button({
  children,
  href,
  variant = "primary",
  size = "medium",
  full = false,
  type = "button",
  ...props
}) {
  const classes = [
    styles.button,
    styles[variant],
    styles[size],
    full ? styles.full : "",
  ].join(" ");

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
