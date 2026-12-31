import styles from "./StoreLoader.module.scss";

// The wait while a page loads. Business stores show their own logo moving in
// the way they chose; Free and Pro stores show the Storely mark. With no brand
// known yet it stays a plain spinner, so nobody sees the wrong logo.
export default function StoreLoader({ brand, full = true }) {
  const own = brand?.plan === "business";
  const kind = own ? brand.loader || "ring" : brand ? "storely" : "plain";
  return (
    <div
      className={`${styles.wrap} ${full ? styles.full : ""}`}
      style={{ "--brand": brand?.color || undefined }}
      role="status"
    >
      <span className={`${styles.mark} ${styles[kind]}`} aria-hidden="true">
        {kind === "storely" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/logo-mark.svg" alt="" />
        )}
        {own &&
          (brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" />
          ) : (
            <b>{brand.name?.trim().slice(0, 1).toUpperCase()}</b>
          ))}
      </span>
      <span className={styles.label}>Loading</span>
    </div>
  );
}
