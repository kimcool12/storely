import StoreNavbar from "@/components/layout/StoreNavbar/StoreNavbar";

export default function StoreLayout({ children }) {
  return (
    <>
      <StoreNavbar />
      {children}
    </>
  );
}
