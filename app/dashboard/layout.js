import { Suspense } from "react";
import AlertBell from "@/components/dashboard/AlertBell";
import SellerTabBar from "@/components/dashboard/SellerTabBar";
import styles from "./layout.module.scss";

export default function DashboardLayout({ children }) {
  return (
    <div className={styles.shell}>
      <Suspense fallback={null}>
        <AlertBell />
      </Suspense>
      {children}
      <Suspense fallback={null}>
        <SellerTabBar />
      </Suspense>
    </div>
  );
}
