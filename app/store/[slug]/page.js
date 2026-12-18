import { notFound } from "next/navigation";
import { fetchStoreBySlug } from "@/lib/stores";
import style from "./page.module.scss";
import ProductList from "@/components/store/ProductList/ProductList";
import ReviewCard from "@/components/store/ReviewCard/ReviewCard";
import { connection } from "next/server";

export default async function StorePage({ params }) {
  await connection();
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);

  if (!store) notFound();

  if (!store.active) {
    return (
      <main>
        <div className={style.paused}>
          <h1 className={style.pausedTitle}>This store is paused</h1>
          <p className={style.pausedText}>
            {store.name} isn’t taking orders right now. Please check back later.
          </p>
        </div>
      </main>
    );
  }

  const initial = store.name?.trim().slice(0, 1).toUpperCase() || "";
  const categories = [...new Set(store.products.map((p) => p.category))];

  const statItems = [
    { label: "Orders", value: store.stats.orders },
    {
      label: "Rating",
      value: store.stats.rating ? `${store.stats.rating} / 5` : "New",
    },
    { label: "On time", value: "—" },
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
              {categories.length > 0 && ` • ${categories.join(", ")}`}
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

      {store.products.length === 0 ? (
        <p className={style.empty}>This store hasn’t added any products yet.</p>
      ) : (
        <ProductList products={store.products} storeSlug={store.slug} />
      )}

      {store.reviews.length > 0 && (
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
      )}
    </main>
  );
}
