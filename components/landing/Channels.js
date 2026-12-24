import Reveal from "@/components/ui/Reveal/Reveal";
import ProductArt from "@/components/landing/ProductArt";
import styles from "./Channels.module.scss";

const stores = [
  { name: "Amaka’s Closet", art: "shirt", item: "Ankara shirt", price: "₦8,500" },
  { name: "Tunde’s Gadgets", art: "headphones", item: "Headphones", price: "₦22,000" },
  { name: "Bisi Beauty", art: "jar", item: "Shea butter", price: "₦3,500" },
  { name: "Kicks by Femi", art: "shoe", item: "Sneakers", price: "₦27,000" },
  { name: "Ngozi Bags", art: "bag", item: "Tote bag", price: "₦12,000" },
  { name: "Sound Plug", art: "speaker", item: "Speaker", price: "₦18,500" },
];

export default function Channels() {
  return (
    <section className={styles.section}>
      <Reveal>
        <h2 className={styles.title}>
          Sell where your buyers already are.{" "}
          <span>One link for Status, Instagram, X and Telegram.</span>
        </h2>
      </Reveal>

      <div className={styles.marquee}>
        <div className={styles.track}>
          {/* the list twice, so the loop has no seam */}
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} aria-label="Example stores">
              {stores.map((store) => (
                <li key={store.name} className={styles.card}>
                  <ProductArt kind={store.art} />
                  <p className={styles.store}>{store.name}</p>
                  <p className={styles.item}>
                    <span>{store.item}</span>
                    <strong>{store.price}</strong>
                  </p>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <p className={styles.caption}>Example stores, for illustration.</p>
    </section>
  );
}
