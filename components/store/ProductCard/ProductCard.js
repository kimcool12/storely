import { formatPrice } from "@/lib/formatPrice";
import styles from "./ProductCard.module.scss";

export default function ProductCard({ name, price, onAdd }) {
  return (
    <div className={styles.card}>
      <div className={styles.photo}>Product photo</div>
      <div className={styles.info}>
        <p className={styles.name}>{name}</p>
        <p className={styles.price}>{formatPrice(price)}</p>
        <button className={styles.button} onClick={onAdd}>
          Add to cart
        </button>
      </div>
    </div>
  );
}
