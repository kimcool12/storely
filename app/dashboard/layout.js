import { Suspense } from "react";
import AlertBell from "@/components/dashboard/AlertBell";
import DashboardContent from "@/components/dashboard/DashboardContent";
import SellerTabBar from "@/components/dashboard/SellerTabBar";
import Skeleton from "@/components/ui/Skeleton/Skeleton";
import styles from "./layout.module.scss";

export default function DashboardLayout({ children }) {
  return (
    <div className={styles.shell}>
      <Suspense fallback={null}>
        <SellerTabBar />
      </Suspense>
      <Suspense fallback={<div className={styles.content} />}>
        <DashboardContent>
          <Suspense fallback={null}>
            <AlertBell />
          </Suspense>
          <Suspense fallback={<Skeleton />}>{children}</Suspense>
        </DashboardContent>
      </Suspense>
    </div>
  );
}
