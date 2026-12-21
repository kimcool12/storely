"use client";
import { useState } from "react";
import Icon from "@/components/ui/Icon/Icon";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import styles from "./StoreActions.module.scss";

export default function StoreActions({ storeName, slug, whatsappNumber }) {
  const [copied, setCopied] = useState(false);

  const askLink = buildWhatsAppLink(
    whatsappNumber,
    `Hello ${storeName}! I have a question about your store on Storely.`,
  );

  async function share() {
    const url = `${window.location.origin}/store/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: storeName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className={styles.actions}>
      <a
        href={askLink}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.button}
      >
        <Icon name="chat" size={18} />
        Ask the seller
      </a>
      <button type="button" className={styles.button} onClick={share}>
        <Icon name="share" size={18} />
        {copied ? "Link copied" : "Share"}
      </button>
    </div>
  );
}
