import { Inter } from "next/font/google";
import "../styles/globals.scss";
import { CartProvider } from "@/components/cart/CartProvider";
import { display } from "@/components/landing/fonts";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  title: "Storely",
  description: "Shop from sellers you can trust.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
