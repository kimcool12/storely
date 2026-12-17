"use client";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./CartBar.module.scss";
import { useParams } from "next/navigation";

export default function CartBar() {
const { slug } = useParams();
const { getCount, getTotal } = useCart();
const count = getCount(slug);
const total = getTotal(slug);

  if (count === 0) return null;

  return (
    <div className={styles.bar}>
      <div className={styles.summary}>
        <p className={styles.detail}>
          {count} {count === 1 ? "item" : "items"} in cart
        </p>
        <p className={styles.total}>{formatPrice(total)}</p>
      </div>
      <Link href={`/cart/${slug}`} className={styles.button}>
        Order on WhatsApp
      </Link>
    </div>
  );
}
