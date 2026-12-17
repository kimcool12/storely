import Navbar from "@/components/layout/Navbar/Navbar";
import Hero from "@/components/home/Hero/Hero";
import HowItWorks from "@/components/home/HowItWorks/HowItWorks";
import Trust from "@/components/home/Trust/Trust";
import Footer from "@/components/layout/Footer/Footer";

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />
      <HowItWorks />
      <Trust />
      <Footer />
    </main>
  );
}
