"use client";
import { useState } from "react";
import { formatPrice } from "@/lib/formatPrice";
import styles from "../ProductList/ProductList.module.scss";

export default function ProductList({ products }) {
  const [active, setActive] = useState("All");
  const categories = [
    "All",
    ...new Set(products.map((product) => product.category)),
  ];

  return (
    <div className={styles.chips}>
      {categories.map((category) => (
        <button
          key={category}
          onClick={() => setActive(category)}
          className={`${styles.chip} ${category === active ? styles.chipActive : ""}`}
        >
          {category}
        </button>
      ))}
    </div>
  );
}

export function ProductCard({ name, price }) {
  return (
    <div className={styles.card}>
      <div>
        <img src="../public/blackshirt.webp" alt="A black shirt"></img>
      </div>

      <div>
        <p>{store.products.map((product) => product.name)}</p>
        <span className={styles.price}>
          {formatPrice(store.products.map((product) => product.prices))}
        </span>
        <button className={styles.button}>Add to cart</button>
      </div>
    </div>
  );
}
