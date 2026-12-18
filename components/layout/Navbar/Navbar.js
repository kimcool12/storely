"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./Navbar.module.scss";

const desktopLinks = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Features", href: "/#trust" },
  { label: "Pricing", href: "/pricing" },
];

const menuLinks = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Why buyers trust us", href: "/#trust" },
  { label: "Pricing", href: "/pricing" },
  { label: "Log in", href: "/login" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className={styles.wrapper}>
        <div className={styles.navbar}>
          <Logo />

          <nav className={styles.links} aria-label="Main">
            {desktopLinks.map((link) => (
              <Link key={link.label} href={link.href} className={styles.link}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className={styles.actions}>
            <Link href="/login" className={styles.login}>
              Log in
            </Link>
            <Button href="/signup" size="small">
              <span className={styles.short}>Create store</span>
              <span className={styles.long}>Create your store</span>
            </Button>
            <button
              className={styles.menuButton}
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              <Icon name="menu" size={24} />
            </button>
          </div>
        </div>

        <div
          id="mobile-menu"
          className={`${styles.overlay} ${open ? styles.overlayOpen : ""}`}
          aria-hidden={!open}
        >
          <div className={styles.menuBar}>
            <Logo />
            <button
              className={styles.closeButton}
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <Icon name="close" size={24} />
            </button>
          </div>

          <nav className={styles.menuLinks} aria-label="Mobile">
            {menuLinks.map((link, index) => (
              <Link
                key={link.label}
                href={link.href}
                className={styles.menuItem}
                style={{ "--i": index }}
                onClick={() => setOpen(false)}
              >
                <span>{link.label}</span>
                <Icon name="chev" size={20} />
              </Link>
            ))}
          </nav>

          <div className={styles.menuActions}>
            <Button href="/signup" size="large" full>
              Create your store
            </Button>
            <p className={styles.caption}>Free to start. Pay on delivery.</p>
          </div>
        </div>
      </header>
    </>
  );
}
