import { Suspense } from "react";
import SellerTabBar from "@/components/dashboard/SellerTabBar";
import styles from "./layout.module.scss";

export default function DashboardLayout({ children }) {
  return (
    <div className={styles.shell}>
      {children}
      <Suspense fallback={null}>
        <SellerTabBar />
      </Suspense>
    </div>
  );
}
