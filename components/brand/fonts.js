import { Nunito, Playfair_Display } from "next/font/google";

// only fetched by stores that pick them
export const classic = Playfair_Display({
  variable: "--font-classic",
  subsets: ["latin"],
  preload: false,
});

export const friendly = Nunito({
  variable: "--font-friendly",
  subsets: ["latin"],
  preload: false,
});
