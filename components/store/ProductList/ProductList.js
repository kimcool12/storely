"use client";
import { useState } from "react";
import styles from "./ProductList.module.scss";
import ProductCard from "../ProductCard/ProductCard";
import { formatPrice } from "@/lib/formatPrice";

export default function ProductList({ products }) {
  const [active, setActive] = useState("All");
  const [cart, setCart] = useState([]);
  const categories = [
    "All",
    ...new Set(products.map((product) => product.category)),
  ];
  const visibleProducts =
    active === "All"
      ? products
      : products.filter((product) => product.category === active);

  function addToCart(product) {
    const existing = cart.find((item) => item.id === product.id);
    if (existing) {
      setCart(
        cart.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item,
        ),
      );
    } else {
      setCart([...cart, { ...product, qty: 1 }]);
    }
    // setCart([...cart, product]);
  }
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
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
      <div className={styles.storehead}>
        <h2 className={styles.heading}>Products</h2>
        <p className={styles.cartCount}>
          Cart: {count} . {formatPrice(total)}
        </p>
      </div>
      <div className={styles.grid}>
        {visibleProducts.map((product) => (
          <ProductCard
            key={product.id}
            name={product.name}
            price={product.price}
            onAdd={() => addToCart(product)}
          />
        ))}
      </div>
    </div>
  );
}
