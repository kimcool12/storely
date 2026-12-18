import { useId } from "react";
import styles from "./Input.module.scss";

export default function Input({
  label,
  labelAction,
  hint,
  hintTone,
  prefix,
  size = "medium",
  type = "text",
  ...props
}) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {labelAction}
      </div>

      <div className={`${styles.box} ${size === "large" ? styles.large : ""}`}>
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <input
          id={id}
          type={type}
          className={styles.input}
          aria-describedby={hint ? hintId : undefined}
          {...props}
        />
      </div>

      {hint && (
        <p
          id={hintId}
          className={`${styles.hint} ${
            hintTone === "success"
              ? styles.hintSuccess
              : hintTone === "error"
                ? styles.hintError
                : ""
          }`}
        >
          {hint}
        </p>
      )}
    </div>
  );
}
