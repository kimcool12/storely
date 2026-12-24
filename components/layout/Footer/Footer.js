import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import styles from "./Footer.module.scss";

const columns = [
  {
    title: "Product",
    links: [
      ["How it works", "/#how-it-works"],
      ["Features", "/#features"],
      ["Why buyers trust it", "/#trust"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Your account",
    links: [
      ["Create your store", "/signup"],
      ["Log in", "/login"],
      ["Reset password", "/forgot-password"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Logo reversed />
          <p>Shop from sellers you can trust.</p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className={styles.title}>{column.title}</h2>
            {column.links.map(([label, href]) => (
              <Link key={href} href={href} className={styles.link}>
                {label}
              </Link>
            ))}
          </nav>
        ))}
        <p className={styles.copyright}>© 2026 Storely</p>
      </div>
    </footer>
  );
}
