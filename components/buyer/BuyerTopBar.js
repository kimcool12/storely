import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./BuyerTopBar.module.scss";

// The store's header sits above every page; inner pages add a way back.
export default function BuyerTopBar({ backHref }) {
  if (!backHref) return null;
  return (
    <Link href={backHref} className={styles.back}>
      <Icon name="back" size={20} />
      Back to store
    </Link>
  );
}
