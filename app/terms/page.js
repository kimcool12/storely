import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import styles from "../legal.module.scss";

export const metadata = { title: "Terms of Use | Storely" };

export default function Page() {
  return (
    <BuyerPage>
      <BuyerTopBar backHref="/" />
      <article className={styles.legal}>
        <h1>Terms of Use</h1>
        <h2>The service</h2>
        <p>
          Storely gives traders an online store and sends orders to them.
          Sellers, not Storely, sell and deliver the goods.
        </p>
        <h2>Sellers</h2>
        <p>
          List only goods you are allowed to sell, describe them honestly and
          honour the orders you confirm.
        </p>
        <h2>Buyers</h2>
        <p>
          Give correct delivery details. Payment is made directly to the seller.
        </p>
        <h2>Reviews and accounts</h2>
        <p>
          Fake orders or reviews are not allowed. We may pause or remove stores
          that break these terms.
        </p>
      </article>
    </BuyerPage>
  );
}
