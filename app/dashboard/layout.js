import { Suspense } from "react";
import AlertBell from "@/components/dashboard/AlertBell";
import SellerTabBar from "@/components/dashboard/SellerTabBar";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import styles from "./layout.module.scss";

export default function DashboardLayout({ children }) {
  return (
    <div className={styles.shell}>
      <Suspense fallback={null}>
        <SellerTabBar />
      </Suspense>
      <div className={styles.content}>
        <Suspense fallback={null}>
          <AlertBell />
        </Suspense>
        <Suspense fallback={<Skeleton />}>{children}</Suspense>
      </div>
    </div>
  );
}
