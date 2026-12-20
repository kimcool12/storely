"use client";
import { useState } from "react";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./ProductCard.module.scss";

export default function ProductCard({ name, price, imageUrl, onAdd }) {
  const [qty, setQty] = useState(1);

  function handleAdd() {
    onAdd(qty);
    setQty(1);
  }

  return (
    <div className={styles.card}>
      <div className={styles.photo}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={name}
            className={styles.photoImg}
            loading="lazy"
          />
        ) : (
          "Product photo"
        )}
      </div>
      <div className={styles.info}>
        <p className={styles.name}>{name}</p>
        <p className={styles.price}>{formatPrice(price)}</p>

        <div className={styles.stepper}>
          <button
            className={styles.stepButton}
            onClick={() => setQty(Math.max(1, qty - 1))}
            disabled={qty === 1}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className={styles.qty}>{qty}</span>
          <button
            className={styles.stepButton}
            onClick={() => setQty(qty + 1)}
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button className={styles.button} onClick={handleAdd}>
          Add to cart
        </button>
      </div>
    </div>
  );
}
