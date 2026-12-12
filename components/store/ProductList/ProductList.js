"use client";
import { useState } from "react";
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
