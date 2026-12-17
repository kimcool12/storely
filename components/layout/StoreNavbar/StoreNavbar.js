"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import Logo from "@/components/layout/Logo/Logo";
import { useCart } from "@/components/cart/CartProvider";
import styles from "./StoreNavbar.module.scss";

export default function StoreNavbar() {
  const { slug } = useParams();
  const { getCount } = useCart();
  const count = getCount(slug);

  return (
    <header className={styles.navbar}>
      <Logo />
      <Link
        href={`/cart/${slug}`}
        className={styles.cartButton}
        aria-label="Open cart"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="9" cy="20" r="1" />
          <circle cx="18" cy="20" r="1" />
          <path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6" />
        </svg>
        {count > 0 && <span className={styles.count}>{count}</span>}
      </Link>
    </header>
  );
}
