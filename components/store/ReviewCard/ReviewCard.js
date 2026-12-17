import styles from "./ReviewCard.module.scss";

export default function ReviewCard({ name, rating, text, verified }) {
  return (
    <div className={styles.card}>
      <div className={styles.top}>
        <div>
          <p className={styles.name}>{name}</p>
          <p className={styles.stars} aria-label={`${rating} out of 5 stars`}>
            {"★".repeat(rating)}
            <span className={styles.emptyStars}>{"★".repeat(5 - rating)}</span>
          </p>
        </div>
        {verified && <div className={styles.tag}>✓ Verified purchase</div>}
      </div>
      <p className={styles.text}>{text}</p>
    </div>
  );
}
