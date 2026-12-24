import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import styles from "../legal.module.scss";

export const metadata = { title: "Privacy Policy | Storely" };

export default function Page() {
  return (
    <BuyerPage>
      <BuyerTopBar backHref="/" />
      <article className={styles.legal}>
        <h1>Privacy Policy</h1>
        <h2>What we collect</h2>
        <p>
          Sellers: name, email, store details and WhatsApp number. Buyers: name,
          phone number, delivery address, order contents and any review or photo
          you choose to post. If you use our WhatsApp bot, we also keep your
          WhatsApp number and your cart so the conversation can continue.
        </p>
        <h2>How we use it</h2>
        <p>
          To run your store, deliver your order, show verified reviews and keep
          the service safe. We do not sell your personal information.
        </p>
        <h2>Who sees it</h2>
        <p>
          A seller sees the details needed to fulfil your order. Our hosting,
          database and messaging providers (including Meta, for WhatsApp)
          process data for us.
        </p>
        <h2>Your choices</h2>
        <p>
          You can ask us to see, correct or delete your information by messaging
          Storely support.
        </p>
      </article>
    </BuyerPage>
  );
}
