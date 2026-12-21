import Icon from "@/components/ui/Icon/Icon";
import styles from "./Stars.module.scss";

export default function Stars({ value, size = 14 }) {
  return (
    <span
      className={styles.stars}
      role="img"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon
          key={n}
          name={n <= Math.round(value) ? "star" : "star-empty"}
          size={size}
        />
      ))}
    </span>
  );
}
