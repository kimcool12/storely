"use client";
import { useState } from "react";
import Link from "next/link";
import Input from "@/components/ui/Input/Input";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./page.module.scss";

const paymentOptions = [
  {
    id: "delivery",
    title: "Pay on delivery",
    detail: "Pay the seller when your order arrives.",
  },
  {
    id: "transfer",
    title: "Pay before delivery",
    detail:
      "Pay by bank transfer. The seller sends their account details on WhatsApp.",
  },
];

export default function CartPage() {
  const { cart, updateQty, total } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState("delivery");

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <Link href="/store/adas-fashion-hub" aria-label="Back to store">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <h1 className={styles.title}>Your cart</h1>
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Items</h2>

        {cart.length === 0 ? (
          <p className={styles.empty}>Your cart is empty.</p>
        ) : (
          cart.map((item) => (
            <div key={item.id} className={styles.item}>
              <div className={styles.thumb} />
              <div className={styles.info}>
                <p className={styles.name}>{item.name}</p>
                <div className={styles.stepper}>
                  <button
                    className={styles.stepButton}
                    onClick={() => updateQty(item.id, -1)}
                    disabled={item.qty === 1}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className={styles.qty}>{item.qty}</span>
                  <button
                    className={styles.stepButton}
                    onClick={() => updateQty(item.id, 1)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
              <p className={styles.linePrice}>
                {formatPrice(item.price * item.qty)}
              </p>
            </div>
          ))
        )}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Your details</h2>
        <Input
          label="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
        />
        <Input
          label="Phone number"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0803 000 0000"
        />
        <Input
          label="Delivery address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street, area, city"
        />
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Payment</h2>
        {paymentOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={payment === option.id}
            onClick={() => setPayment(option.id)}
            className={`${styles.option} ${payment === option.id ? styles.optionSelected : ""}`}
          >
            <span className={styles.radio}>
              {payment === option.id && <span className={styles.dot} />}
            </span>
            <span className={styles.optionText}>
              <span className={styles.optionTitle}>{option.title}</span>
              <span className={styles.optionDetail}>{option.detail}</span>
            </span>
          </button>
        ))}
      </section>

      {cart.length > 0 && <p>Total: {formatPrice(total)}</p>}
    </main>
  );
}
