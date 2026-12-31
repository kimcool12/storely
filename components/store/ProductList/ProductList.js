"use client";
import { useState } from "react";
import Button from "@/components/ui/Button/Button";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import ProductCard from "../ProductCard/ProductCard";
import styles from "./ProductList.module.scss";

// The catalogue with search and categories; `bare` is a hand-picked few.
export default function ProductList({
  products,
  storeSlug,
  layout,
  title,
  bare = false,
}) {
  const list = layout === "list";
  const [active, setActive] = useState("All");
  const [query, setQuery] = useState("");
  const { addToCart, updateQty, removeFromCart, getQty, getTotal, getCount } =
    useCart();

  const total = getTotal(storeSlug);
  const count = getCount(storeSlug);

  const categories = [
    "All",
    ...new Set(products.map((product) => product.category)),
  ];
  const wanted = query.trim().toLowerCase();
  const visibleProducts = products.filter(
    (product) =>
      (active === "All" || product.category === active) &&
      product.name.toLowerCase().includes(wanted),
  );

  return (
    <>
      <div className={styles.head}>
        <h2 className={styles.heading}>{title || "Products"}</h2>
        {!bare && (
          <input
            type="search"
            className={styles.search}
            placeholder="Search products"
            aria-label="Search products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
      </div>

      {!bare && categories.length > 2 && (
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

      )}

      {visibleProducts.length === 0 && (
        <p className={styles.count}>Nothing matches your search.</p>
      )}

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

      {!bare && count > 0 && (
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
