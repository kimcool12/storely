import styles from "./Skeleton.module.scss";

// the shape of a screen while its data is on the way
export default function Skeleton() {
  return (
    <div className={styles.wrap} role="status" aria-label="Loading">
      <span className={styles.title} />
      <span className={styles.card} />
      <span className={styles.card} />
      <span className={styles.card} />
    </div>
  );
}
