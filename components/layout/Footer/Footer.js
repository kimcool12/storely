import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import styles from "./Footer.module.scss";

const links = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Trust", href: "/#trust" },
  { label: "Pricing", href: "/pricing" },
  { label: "Log in", href: "/login" },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <Logo reversed />
      <p className={styles.tagline}>Shop from sellers you can trust.</p>
      <nav className={styles.links} aria-label="Footer">
        {links.map((link) => (
          <Link key={link.label} href={link.href} className={styles.link}>
            {link.label}
          </Link>
        ))}
      </nav>
      <p className={styles.copyright}>© 2026 Storely</p>
    </footer>
  );
}
