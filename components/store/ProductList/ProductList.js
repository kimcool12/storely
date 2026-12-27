"use client";
import { useState } from "react";
import Button from "@/components/ui/Button/Button";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import ProductCard from "../ProductCard/ProductCard";
import styles from "./ProductList.module.scss";

export default function ProductList({ products, storeSlug, layout }) {
  const list = layout === "list";
  const [active, setActive] = useState("All");
  const { addToCart, updateQty, removeFromCart, getQty, getTotal, getCount } =
    useCart();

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
    <>
      <div className={styles.chips} role="radiogroup" aria-label="Categories">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            role="radio"
            aria-checked={category === active}
            onClick={() => setActive(category)}
            className={`${styles.chip} ${category === active ? styles.chipActive : ""}`}
          >
            {category}
          </button>
        ))}
      </div>

      <div className={styles.head}>
        <h2 className={styles.heading}>Products</h2>
        <p className={styles.count}>
          {visibleProducts.length}{" "}
          {visibleProducts.length === 1 ? "item" : "items"}
        </p>
      </div>

      <div className={`${styles.grid} ${list ? styles.list : ""}`}>
        {visibleProducts.map((product) => (
          <ProductCard
            row={list}
            key={product.id}
            href={`/store/${storeSlug}/product/${product.id}`}
            name={product.name}
            price={product.price}
            imageUrl={product.image_url}
            available={product.available}
            qty={getQty(storeSlug, product.id)}
            onAdd={() => addToCart(product, 1, storeSlug)}
            onPlus={() => updateQty(storeSlug, product.id, 1)}
            onMinus={() =>
              getQty(storeSlug, product.id) <= 1
                ? removeFromCart(storeSlug, product.id)
                : updateQty(storeSlug, product.id, -1)
            }
          />
        ))}
      </div>

      {count > 0 && (
        <div className={styles.cartBar}>
          <div className={styles.cartText}>
            <span className={styles.cartDetail}>
              {count} {count === 1 ? "item" : "items"}
            </span>
            <span className={styles.cartTotal}>{formatPrice(total)}</span>
          </div>
          <Button href={`/cart/${storeSlug}`} size="large">
            View cart
          </Button>
        </div>
      )}
    </>
  );
}
