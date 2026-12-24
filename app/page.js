import Navbar from "@/components/layout/Navbar/Navbar";
import Footer from "@/components/layout/Footer/Footer";
import Hero from "@/components/landing/Hero";
import Channels from "@/components/landing/Channels";
import Steps from "@/components/landing/Steps";
import Features from "@/components/landing/Features";
import TrustRules from "@/components/landing/TrustRules";
import Plans from "@/components/landing/Plans";
import FinalCta from "@/components/landing/FinalCta";
import { display } from "@/components/landing/fonts";

export const metadata = {
  title: "Storely | Your WhatsApp, now a real shop",
  description:
    "Put your products on one link and get orders on WhatsApp. Free to start.",
};

export default function Home() {
  return (
    <main className={display.variable}>
      <Navbar overDark />
      <Hero />
      <Channels />
      <Steps />
      <Features />
      <TrustRules />
      <Plans />
      <FinalCta />
      <Footer />
    </main>
  );
}
