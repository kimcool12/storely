"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import ReportButton from "@/components/store/ReportButton";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import styles from "./ProductDetailView.module.scss";

export default function ProductDetailView({ product, store }) {
  const { addToCart } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const initial = store.name.trim().slice(0, 1).toUpperCase();

  const askLink = buildWhatsAppLink(
    store.whatsappNumber,
    `Hello ${store.name}! I'm interested in ${product.name} (${formatPrice(product.price)}) on Storely.`,
  );

  function add() {
    addToCart(product, qty, store.slug);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  return (
    <BuyerPage wide>
      <BuyerTopBar storeSlug={store.slug} backHref={`/store/${store.slug}`} />

      <div className={styles.layout}>
      <div className={styles.photo}>
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className={styles.photoImg}
          />
        ) : (
          <>
            <Icon name="image" size={44} />
            <span className={styles.photoLabel}>Product photo</span>
          </>
        )}
      </div>

      <div className={styles.side}>
      <section className={styles.info}>
        <div className={styles.tags}>
          <span className={styles.tagCategory}>{product.category}</span>
          <span
            className={`${styles.tag} ${product.available ? styles.tagIn : styles.tagOut}`}
          >
            {product.available ? "In stock" : "Out of stock"}
          </span>
        </div>
        <h1 className={styles.name}>{product.name}</h1>
        <p className={styles.price}>{formatPrice(product.price)}</p>
        {product.description && (
          <p className={styles.description}>{product.description}</p>
        )}
      </section>

      <section className={styles.quantity}>
        <span className={styles.quantityLabel}>Quantity</span>
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.stepButton}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            aria-label="One less"
          >
            −
          </button>
          <span className={styles.qty} aria-live="polite">
            {qty}
          </span>
          <button
            type="button"
            className={styles.stepButton}
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            aria-label="One more"
          >
            +
          </button>
        </div>
      </section>

      <section className={styles.delivery}>
        <div className={styles.row}>
          <Icon name="truck" size={20} />
          <span className={styles.rowLabel}>Delivery fee</span>
          <span className={styles.rowValue}>
            {store.deliveryFee > 0 ? formatPrice(store.deliveryFee) : "Free"}
          </span>
        </div>
        <div className={styles.row}>
          <Icon name="shield" size={20} />
          <span className={styles.rowLabel}>Payment</span>
          <span className={styles.rowValue}>Pay on delivery</span>
        </div>
      </section>

      <section className={styles.seller}>
        <div className={styles.avatar}>{initial}</div>
        <div className={styles.sellerInfo}>
          <p className={styles.sellerName}>{store.name}</p>
          <div className={styles.sellerMeta}>
            {store.verified && (
              <span className={styles.verified}>
                <Icon name="check-small" size={12} />
                Verified
              </span>
            )}
            <span className={styles.metaText}>
              {store.orders} orders ·{" "}
              {store.rating ? `${store.rating} / 5` : "New"}
            </span>
          </div>
        </div>
        <Link href={`/store/${store.slug}`} className={styles.visit}>
          Visit
        </Link>
      </section>

      <div className={styles.actions}>
        <a
          href={askLink}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.ask}
        >
          <Icon name="chat" size={18} />
          Ask
        </a>
        <button
          type="button"
          className={styles.add}
          onClick={add}
          disabled={!product.available}
        >
          {!product.available
            ? "Unavailable"
            : added
              ? "Added to cart ✓"
              : `Add to cart · ${formatPrice(product.price * qty)}`}
        </button>
      </div>
        <ReportButton kind="product" id={product.id} />
        </div>
      </div>
    </BuyerPage>
  );
}
