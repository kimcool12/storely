import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./OrderCard.module.scss";
import { formatWhen } from "@/lib/formatWhen";

const statusLabels = {
  new: "New",
  confirmed: "Confirmed",
  delivered: "Delivered",
};

function itemsText(items) {
  return items
    .map((item) => (item.qty > 1 ? `${item.name} ×${item.qty}` : item.name))
    .join(", ");
}

export default function OrderCard({
  order,
  storeName,
  onConfirm,
  onDeliver,
  index = 0,
}) {
  const count = order.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <article className={styles.card} style={{ "--i": index }}>
      <div className={styles.top}>
        <div className={styles.store}>
          <Icon name="store" size={16} />
          <span className={styles.storeName}>{storeName}</span>
        </div>
        <span className={`${styles.status} ${styles[order.status]}`}>
          {statusLabels[order.status]}
        </span>
      </div>

      <p className={styles.meta}>
        Order #{String(order.number).padStart(4, "0")} ·{" "}
        {formatWhen(order.createdAt)}
      </p>
      <p className={styles.buyer}>
        {order.buyer} · {count} {count === 1 ? "item" : "items"}
      </p>
      <p className={styles.items}>{itemsText(order.items)}</p>

      <div className={styles.bottom}>
        <p className={styles.total}>{formatPrice(order.total)}</p>

        {order.status === "new" && (
          <Button size="compact" onClick={onConfirm}>
            Confirm order
          </Button>
        )}
        {order.status === "confirmed" && (
          <Button size="compact" variant="secondary" onClick={onDeliver}>
            Mark as delivered
          </Button>
        )}
        {order.status === "delivered" && (
          <p className={styles.note}>Review requested</p>
        )}
      </div>
    </article>
  );
}
