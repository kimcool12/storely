"use client";
import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import BrandMark from "@/components/brand/BrandMark";
import { useBrand } from "@/components/brand/BrandShell";
import { useCart } from "@/components/cart/CartProvider";
import styles from "./BuyerTopBar.module.scss";

export default function BuyerTopBar({ storeSlug, backHref }) {
  const { getCount } = useCart();
  const brand = useBrand();
  const count = storeSlug ? getCount(storeSlug) : 0;

  return (
    <div className={styles.bar}>
      <div className={styles.left}>
        {backHref && (
          <Link href={backHref} className={styles.back} aria-label="Go back">
            <Icon name="back" size={24} />
          </Link>
        )}
        <BrandMark brand={brand} />
      </div>

      {storeSlug && (
        <Link
          href={`/cart/${storeSlug}`}
          className={styles.cart}
          aria-label="Open cart"
        >
          <Icon name="cart" size={22} />
          {count > 0 && <span className={styles.count}>{count}</span>}
        </Link>
      )}
    </div>
  );
}
