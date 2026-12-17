import { Suspense } from "react";
import StoreNavbar from "@/components/layout/StoreNavbar/StoreNavbar";
import CartBar from "@/components/store/CartBar/CartBar";

export default function StoreLayout({ children }) {
  return (
    <>
      <Suspense fallback={null}>
        <StoreNavbar />
      </Suspense>
      {children}
      <Suspense fallback={null}>
        <CartBar />
      </Suspense>
    </>
  );
}
