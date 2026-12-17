import { notFound } from "next/navigation";
import { getStoreBySlug } from "@/data/store";
import style from "./page.module.scss";
import ProductList from "@/components/store/ProductList/ProductList";
import ReviewCard from "@/components/store/ReviewCard/ReviewCard";

export default async function StorePage({ params }) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);

  if (!store) notFound();

  const initial = store.name?.trim().slice(0, 1).toUpperCase() || "";
  const statItems = [
    { label: "Orders", value: store.stats.orders },
    { label: "Rating", value: `${store.stats.rating} / 5` },
    { label: "On time", value: `${store.stats.onTime}%` },
  ];
  return (
    <main>
      <div className={style.storeheader}>
        <div className={style.storetitle}>
          <div className={style.initial}>{initial}</div>
          <div className={style.storehead}>
            <h1 className={style.storename}>{store.name}</h1>
            <p className={style.paragraph}>
              {store.location}
              {" • "}
              {[
                ...new Set(store.products.map((product) => product.category)),
              ].join(`, `)}
            </p>
          </div>
        </div>

        {store.verified && <div className={style.badge}>✓ Verified seller</div>}

        <div className={style.stats}>
          {statItems.map((statItem) => (
            <div key={statItem.label} className={style.stat}>
              <p className={style.statvalue}>{statItem.value}</p>
              <p className={style.statlabel}>{statItem.label}</p>
            </div>
          ))}
        </div>
        <div className={style.note}>
          Pay on delivery available. Your order opens in the seller’s WhatsApp.
        </div>
      </div>
      <ProductList products={store.products} storeSlug={store.slug} />
      <section className={style.reviews}>
        <h2 className={style.reviewsTitle}>Verified reviews</h2>
        {store.reviews.map((review) => (
          <ReviewCard
            key={review.id}
            name={review.name}
            rating={review.rating}
            text={review.text}
            verified={review.verified}
          />
        ))}
      </section>
    </main>
  );
}
