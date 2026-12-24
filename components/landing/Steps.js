"use client";
import { useEffect, useState } from "react";
import ProductArt from "@/components/landing/ProductArt";
import styles from "./Steps.module.scss";

const steps = [
  {
    title: "Add your products",
    text: "A photo, a name and a price, straight from your phone.",
  },
  {
    title: "Share your link",
    text: "Post it on WhatsApp Status, Instagram, X or Telegram.",
  },
  {
    title: "Take orders",
    text: "Each order arrives as a list with the total. Confirm it, deliver it, done.",
  },
];

function Screen({ index }) {
  if (index === 0) {
    return (
      <div className={styles.panel}>
        <div className={styles.photo}>
          <ProductArt kind="shirt" />
        </div>
        <div className={styles.field}>
          <small>Product name</small>Ankara shirt
        </div>
        <div className={styles.field}>
          <small>Price</small>₦8,500
        </div>
        <div className={styles.fakeButton}>Save product</div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className={styles.panel}>
        <p className={styles.panelTitle}>Your store link</p>
        <div className={styles.link}>storely.com/store/amakas-closet</div>
        {["WhatsApp Status", "Instagram bio", "X post", "Telegram channel"].map(
          (place, i) => (
            <div key={place} className={styles.row} style={{ "--i": i }}>
              <span>{place}</span>
              <strong>Share</strong>
            </div>
          ),
        )}
      </div>
    );
  }
  return (
    <div className={styles.panel}>
      <p className={styles.panelTitle}>Orders</p>
      {[
        ["#1042", "Chidi O.", "₦16,500", "New"],
        ["#1041", "Funke A.", "₦10,000", "Confirmed"],
        ["#1040", "Musa I.", "₦23,500", "Delivered"],
      ].map(([number, name, total, status], i) => (
        <div key={number} className={styles.row} style={{ "--i": i }}>
          <span>
            <strong>{number}</strong> {name}
            <small>{total}</small>
          </span>
          <em className={styles[status]}>{status}</em>
        </div>
      ))}
    </div>
  );
}

export default function Steps() {
  const [active, setActive] = useState(0);
  // plays by itself until the reader picks a step
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const timer = setTimeout(() => setActive((active + 1) % steps.length), 5000);
    return () => clearTimeout(timer);
  }, [active, auto]);

  return (
    <section id="how-it-works" className={styles.section}>
      <div className={styles.inner}>
        <div>
          <h2 className={styles.title}>Open for orders in three steps</h2>
          <ol className={styles.list}>
            {steps.map((step, index) => (
              <li key={step.title}>
                <button
                  type="button"
                  className={`${styles.step} ${active === index ? styles.active : ""} ${auto ? styles.auto : ""}`}
                  aria-current={active === index ? "step" : undefined}
                  onClick={() => {
                    setActive(index);
                    setAuto(false);
                  }}
                >
                  <span className={styles.number}>{index + 1}</span>
                  <span>
                    <strong>{step.title}</strong>
                    <span className={styles.text}>{step.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className={styles.stage} aria-hidden="true">
          <div key={active} className={styles.screen}>
            <Screen index={active} />
          </div>
        </div>
      </div>
    </section>
  );
}
