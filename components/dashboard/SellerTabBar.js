"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/layout/Logo/Logo";
import styles from "./SellerTabBar.module.scss";

const tabs = [
  { label: "Orders", href: "/dashboard", icon: "tab-orders" },
  { label: "Products", href: "/dashboard/products", icon: "tab-products" },
  { label: "Share", href: "/dashboard/share", icon: "tab-share" },
  { label: "Profile", href: "/dashboard/profile", icon: "tab-profile" },
];

export default function SellerTabBar() {
  const pathname = usePathname();
  // on phones the add/edit and profile sub-screens have no tab bar
  const sub =
    pathname.startsWith("/dashboard/products/") ||
    pathname.startsWith("/dashboard/profile/");
  return (
    <nav
      className={`${styles.bar} ${sub ? styles.sub : ""}`}
      aria-label="Seller"
    >
      <div className={styles.logo}>
        <Logo reversed />
      </div>
      {tabs.map((tab) => {
        const active =
          tab.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.label}
            href={tab.href}
            className={`${styles.tab} ${active ? styles.active : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span
              className={styles.icon}
              style={{ "--icon": `url(/icons/${tab.icon}.svg)` }}
            />
            <span className={styles.label}>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
