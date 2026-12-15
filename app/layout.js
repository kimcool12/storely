import { Inter } from "next/font/google";
import "../styles/globals.scss";
import Navbar from "@/components/layout/Navbar/Navbar";
import { CartProvider } from "@/components/cart/CartProvider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata = {
  title: "Storely",
  description: "shop from sellers you can trust",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
