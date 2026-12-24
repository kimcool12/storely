"use client";
import { useState } from "react";
import { SITE } from "@/lib/site";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import { formatPrice } from "@/lib/formatPrice";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import styles from "./OrderSentView.module.scss";

const STATUS = { new: "Sent", confirmed: "Confirmed", delivered: "Delivered" };

export default function OrderSentView({ refCode, order }) {
  const [copied, setCopied] = useState(false);
  const trackPath = `/order/${refCode}`;

  function openWhatsApp() {
    let link = "";
    try {
      link = sessionStorage.getItem(`storely-wa-${order.token}`) || "";
    } catch {}

    if (!link) {
      const message = `Hello ${order.store.name}! I placed Order #${order.number} on Storely.`;
      link = buildWhatsAppLink(order.store.whatsapp_number, message);
    }

    window.open(link, "_blank", "noopener,noreferrer");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${trackPath}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <BuyerPage>
      <BuyerTopBar />

      <div className={styles.heading}>
        <div className={styles.successIcon}>
          <Icon name="check-success" size={36} />
        </div>
        <h1 className={styles.title}>Order placed</h1>
        <p className={styles.sub}>
          Now send it to {order.store.name} on WhatsApp so they can confirm it.
        </p>
      </div>

      <section className={styles.card}>
        <div className={styles.cardTop}>
          <p className={styles.cardTitle}>Order #{order.number}</p>
          <span className={styles.pill}>{STATUS[order.status]}</span>
        </div>

        {order.items.map((item, index) => (
          <div key={index} className={styles.line}>
            <span className={styles.lineLabel}>
              {item.qty} × {item.name}
            </span>
            <span className={styles.lineValue}>
              {formatPrice(item.price * item.qty)}
            </span>
          </div>
        ))}

        <div className={styles.line}>
          <span className={styles.lineLabel}>Delivery</span>
          <span className={styles.lineValue}>
            {formatPrice(order.delivery_fee)}
          </span>
        </div>

        <div className={styles.divider} />

        <div className={styles.total}>
          <span className={styles.totalLabel}>
            {order.payment === "delivery"
              ? "Total (pay on delivery)"
              : "Total (bank transfer)"}
          </span>
          <span className={styles.totalValue}>{formatPrice(order.total)}</span>
        </div>
      </section>

      <section className={styles.card}>
        <p className={styles.cardTitle}>What happens next</p>

        {[
          "The seller confirms your order on WhatsApp",
          order.payment === "delivery"
            ? "You pay when your order arrives"
            : "The seller sends their account details and you pay by transfer",
          "Confirm delivery here and leave a verified review",
        ].map((text, index) => (
          <div key={text} className={styles.step}>
            <span className={styles.num}>{index + 1}</span>
            <span className={styles.stepText}>{text}</span>
          </div>
        ))}

        <div className={styles.track}>
          <span className={styles.trackLink}>
            {SITE}/order/{refCode}
          </span>
          <button type="button" className={styles.copy} onClick={copyLink}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className={styles.hint}>
          Save this link to confirm delivery later. Don’t share it with anyone.
        </p>
      </section>

      <Button size="large" full onClick={openWhatsApp}>
        <Icon name="chat-white" size={18} />
        Open WhatsApp chat
      </Button>
      <Button
        href={`/store/${order.store.slug}`}
        size="large"
        variant="secondary"
        full
      >
        Back to store
      </Button>
    </BuyerPage>
  );
}
