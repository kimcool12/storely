"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./Navbar.module.scss";

const links = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "Why buyers trust it", href: "/#trust" },
  { label: "Pricing", href: "/pricing" },
];

// overDark: the bar starts see-through on top of a dark hero
export default function Navbar({ overDark = false }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const clear = overDark && !scrolled;

  return (
    <header
      className={`${styles.header} ${clear ? styles.clear : ""} ${overDark ? "" : styles.light}`}
    >
      <div className={styles.bar}>
        <Logo reversed={clear} />

        <nav className={styles.links} aria-label="Main">
          {links.map((link) => (
            <Link key={link.label} href={link.href} className={styles.link}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          <Link href="/login" className={styles.login}>
            Log in
          </Link>
          <Link href="/signup" className={styles.start}>
            Start for free
          </Link>
          <button
            type="button"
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
        inert={!open}
      >
        <div className={styles.menuBar}>
          <Logo />
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" size={24} />
          </button>
        </div>
        <nav className={styles.menuLinks} aria-label="Mobile">
          {[...links, { label: "Log in", href: "/login" }].map((link) => (
            <Link key={link.label} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/signup" className={styles.menuStart}>
          Start for free
        </Link>
      </div>
    </header>
  );
}
