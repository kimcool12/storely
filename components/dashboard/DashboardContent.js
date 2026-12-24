"use client";
import { usePathname } from "next/navigation";
import styles from "@/app/dashboard/layout.module.scss";

// forms and single lists read better in a narrow column
const NARROW = /\/(new|edit|appearance|billing|alerts|reviews)$|\/products\/\d+$/;

export default function DashboardContent({ children }) {
  const narrow = NARROW.test(usePathname());
  return (
    <div className={`${styles.content} ${narrow ? styles.narrow : ""}`}>
      {children}
    </div>
  );
}
