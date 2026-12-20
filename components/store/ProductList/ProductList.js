"use client";
import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import styles from "./ProductList.module.scss";
import ProductCard from "../ProductCard/ProductCard";
import { formatPrice } from "@/lib/formatPrice";

export default function ProductList({ products, storeSlug }) {
  const [active, setActive] = useState("All");
  const { addToCart, getTotal, getCount } = useCart();
  const total = getTotal(storeSlug);
  const count = getCount(storeSlug);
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
      <div className={styles.storehead}>
        <h2 className={styles.heading}>Products</h2>
        <p className={styles.cartCount}>
          Cart: {count} · {formatPrice(total)}
        </p>
      </div>
      <div className={styles.grid}>
        {visibleProducts.map((product) => (
          <ProductCard
            key={product.id}
            name={product.name}
            price={product.price}
            imageUrl={product.image_url}
            onAdd={(qty) => addToCart(product, qty, storeSlug)}
          />
        ))}
      </div>
    </div>
  );
}
