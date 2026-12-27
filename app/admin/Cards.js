import styles from "./admin.module.scss";

export default function Cards({ items }) {
  return (
    <dl className={styles.cards}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
