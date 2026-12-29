import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./ProductCard.module.scss";

export default function ProductCard({
  href,
  name,
  price,
  imageUrl,
  available = true,
  qty = 0,
  onAdd,
  onMinus,
  onPlus,
  row = false,
}) {
  return (
    <article className={`${styles.card} ${row ? styles.row : ""}`}>
      <Link href={href} className={styles.photo} aria-label={name}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            className={styles.photoImg}
            loading="lazy"
          />
        ) : (
          <Icon name="image" size={28} />
        )}
        {!available && <span className={styles.tag}>Out of stock</span>}
      </Link>

      <div className={styles.info}>
        <Link
          href={href}
          className={`${styles.text} ${available ? "" : styles.muted}`}
        >
          <span className={styles.name}>{name}</span>
          <span className={styles.price}>{formatPrice(price)}</span>
        </Link>

        {!available ? (
          <button type="button" className={styles.unavailable} disabled>
            Unavailable
          </button>
        ) : qty > 0 ? (
          <div className={styles.stepper}>
            <button
              type="button"
              className={styles.stepButton}
              onClick={onMinus}
              aria-label={`Remove one ${name}`}
            >
              −
            </button>
            <span className={styles.qty} aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              className={styles.stepButton}
              onClick={onPlus}
              aria-label={`Add one more ${name}`}
            >
              +
            </button>
          </div>
        ) : (
          <button type="button" className={styles.add} onClick={onAdd}>
            Add to cart
          </button>
        )}
      </div>
    </article>
  );
}
