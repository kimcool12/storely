import { connection } from "next/server";
import { fetchStoreBySlug } from "@/lib/stores";
import { BOT_NUMBER } from "@/lib/site";
import Link from "next/link";
import BrandShell from "@/components/brand/BrandShell";
import Icon from "@/components/ui/Icon/Icon";
import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import StoreActions from "@/components/store/StoreActions";
import ProductList from "@/components/store/ProductList/ProductList";
import ReviewItem from "@/components/store/ReviewItem";
import style from "./page.module.scss";

// the preview people see when the link is shared on WhatsApp
export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);

  const title = `${store.name} | Storely`;
  const description = `Shop ${store.name} in ${store.location} and order on WhatsApp.`;
  return {
    title,
    description,
    openGraph: { title, description, siteName: "Storely", type: "website" },
  };
}

export default async function StorePage({ params }) {
  await connection();
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);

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
    {
      label: "On time",
      value: store.stats.onTime === null ? "—" : `${store.stats.onTime}%`,
    },
  ];

  return (
    <BrandShell brand={store.brand}>
      <BuyerPage wide>
        <BuyerTopBar storeSlug={store.slug} />

        <section className={style.header}>
          <div className={style.identity}>
            {store.brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.brand.logoUrl} alt="" className={style.logo} />
            ) : (
              <div className={style.initial}>{initial}</div>
            )}{" "}
            <div className={style.storehead}>
              <h1 className={style.storename}>{store.name}</h1>
              <p className={style.info}>
                {store.location}
                {categories.length > 0 && ` · ${categories.join(", ")}`}
              </p>
            </div>
          </div>

          {store.verified && (
            <span className={style.badge}>
              <Icon name="check-small" size={12} />
              Verified seller
            </span>
          )}

          <div className={style.stats}>
            {statItems.map((item) => (
              <div key={item.label} className={style.stat}>
                <p className={style.statvalue}>{item.value}</p>
                <p className={style.statlabel}>{item.label}</p>
              </div>
            ))}
          </div>

          <div className={style.note}>
            Pay on delivery available. Your order opens in the seller’s
            WhatsApp.
          </div>

          <StoreActions
            storeName={store.name}
            slug={store.slug}
            whatsappNumber={store.whatsappNumber}
          />

          {BOT_NUMBER && (
            <a
              href={`https://wa.me/${BOT_NUMBER}?text=${encodeURIComponent(`shop ${store.slug}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={style.botLink}
            >
              Shop this store inside WhatsApp
            </a>
          )}
        </section>

        {store.products.length === 0 ? (
          <p className={style.empty}>
            This store hasn’t added any products yet.
          </p>
        ) : (
          <ProductList products={store.products} storeSlug={store.slug} />
        )}

        {store.reviews.length > 0 && (
          <section className={style.reviews}>
            <div className={style.reviewsHead}>
              <h2 className={style.reviewsTitle}>What buyers say</h2>
              <Link
                href={`/store/${store.slug}/reviews`}
                className={style.seeAll}
              >
                See all reviews
              </Link>
            </div>
            {store.reviews.slice(0, 2).map((review) => (
              <ReviewItem
                key={review.id}
                review={review}
                storeName={store.name}
                compact
              />
            ))}
          </section>
        )}

        {/* room for the fixed cart bar */}
        <div className={style.spacer} />
      </BuyerPage>
    </BrandShell>
  );
}
