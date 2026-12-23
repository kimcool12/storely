import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import styles from "./BrandMark.module.scss";

export default function BrandMark({ brand }) {
  if (!brand?.custom) return <Logo />;

  return (
    <Link href={`/store/${brand.slug}`} className={styles.mark}>
      <span className={styles.tile}>
        {brand.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt="" />
        ) : (
          brand.name.trim().slice(0, 1).toUpperCase()
        )}
      </span>
      <span className={styles.name}>{brand.name}</span>
    </Link>
  );
}
