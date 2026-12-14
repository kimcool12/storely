"use client";
import { useState } from "react";
import styles from "./ProductList.module.scss";
import ProductCard from "../ProductCard/ProductCard";

export default function ProductList({ products }) {
  const [active, setActive] = useState("All");
  const categories = [
    "All",
    ...new Set(products.map((product) => product.category)),
  ];
  const visibleProducts =
    active === "All"
      ? products
      : products.filter((product) => product.category === active);

  return (
    <div>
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

      <div className={styles.grid}>
        {visibleProducts.map((product) => (
          <ProductCard
            key={product.id}
            name={product.name}
            price={product.price}
          />
        ))}
      </div>
    </div>
  );
}
