"use client";
import { useState } from "react";
import ProductArt from "@/components/landing/ProductArt";
import styles from "./BrandPlayground.module.scss";

const colors = [
  ["Green", "#0b7a4b"],
  ["Blue", "#2457d6"],
  ["Purple", "#6d37c9"],
  ["Pink", "#c2286b"],
  ["Orange", "#b84a0f"],
  ["Black", "#141414"],
];

export default function BrandPlayground() {
  const [color, setColor] = useState(colors[0][1]);

  return (
    <div className={styles.wrap} style={{ "--brand": color }}>
      <div className={styles.store} aria-hidden="true">
        <div className={styles.head}>
          <span className={styles.logo}>A</span>
          <strong>Amaka’s Closet</strong>
        </div>
        <div className={styles.items}>
          {["shirt", "bag", "shoe"].map((kind) => (
            <div key={kind}>
              <ProductArt kind={kind} />
              <span className={styles.add}>Add to cart</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.swatches} role="group" aria-label="Preview a store colour">
        {colors.map(([name, value]) => (
          <button
            key={value}
            type="button"
            aria-label={name}
            aria-pressed={color === value}
            style={{ background: value }}
            onClick={() => setColor(value)}
          />
        ))}
      </div>
    </div>
  );
}
