"use client";
import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import { useCart } from "@/components/cart/CartProvider";
import { navFor } from "@/lib/storeBrand";
import BrandMark from "./BrandMark";
import styles from "./SiteHeader.module.scss";

// the top of a store's website: its name, its pages and the cart
export default function SiteHeader({ brand }) {
  const { getCount } = useCart();
  const count = getCount(brand.slug);

  return (
    <header className={styles.header} data-align={brand.theme.header}>
      <div className={styles.inner}>
        <div className={styles.mark}>
          <BrandMark brand={brand} />
        </div>
        <nav className={styles.nav} aria-label="Store">
          {navFor(brand).map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <Link
          href={`/cart/${brand.slug}`}
          className={styles.cart}
          aria-label="Open cart"
        >
          <Icon name="cart" size={22} />
          {count > 0 && <span className={styles.count}>{count}</span>}
        </Link>
      </div>
    </header>
  );
}
