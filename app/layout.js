import { Inter } from "next/font/google";
import "../styles/globals.scss";
import { CartProvider } from "@/components/cart/CartProvider";
import { display } from "@/components/landing/fonts";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata = {
  // set here rather than as a file, so a store's own preview can replace it
  openGraph: { images: ["/share.png"] },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://storely.digital",
  ),
  title: "Storely: Create Your Online Store, No Website Needed",
  description:
    "Put your products on one link and share it anywhere. A simple online store for any business without a website.",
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
