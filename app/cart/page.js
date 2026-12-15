"use client";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./page.module.scss";

export default function CartPage() {
  const { cart, updateQty, total } = useCart();

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <Link href="/store/adas-fashion-hub" aria-label="Back to store">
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
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <h1 className={styles.title}>Your cart</h1>
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Items</h2>

        {cart.length === 0 ? (
          <p className={styles.empty}>Your cart is empty.</p>
        ) : (
          cart.map((item) => (
            <div key={item.id} className={styles.item}>
              <div className={styles.thumb} />
              <div className={styles.info}>
                <p className={styles.name}>{item.name}</p>
                <div className={styles.stepper}>
                  <button
                    className={styles.stepButton}
                    onClick={() => updateQty(item.id, -1)}
                    disabled={item.qty === 1}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className={styles.qty}>{item.qty}</span>
                  <button
                    className={styles.stepButton}
                    onClick={() => updateQty(item.id, 1)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
              <p className={styles.linePrice}>
                {formatPrice(item.price * item.qty)}
              </p>
            </div>
          ))
        )}
      </section>

      {cart.length > 0 && <p>Total: {formatPrice(total)}</p>}
    </main>
  );
}
