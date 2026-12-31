import Link from "next/link";
import Icon from "@/components/ui/Icon/Icon";
import BuyerPage from "@/components/buyer/BuyerPage";
import StoreActions from "@/components/store/StoreActions";
import ProductList from "@/components/store/ProductList/ProductList";
import ReviewItem from "@/components/store/ReviewItem";
import { sectionsFor } from "@/lib/storeBrand";
import { formatPrice } from "@/lib/formatPrice";
import { BOT_NUMBER } from "@/lib/site";
import style from "./Storefront.module.scss";

export default function Storefront({ store }) {
  const sections = sectionsFor(store.brand.theme);
  const hasHero = sections.some((s) => s.type === "hero" && !s.hidden);

  return (
    <BuyerPage wide>
      {!hasHero && <h1 className={style.srOnly}>{store.name}</h1>}
      {sections.map((section, i) =>
        section.hidden ? null : (
          <Section
            key={i}
            id={section.type === "products" ? "products" : `s-${i}`}
            section={section}
            store={store}
          />
        ),
      )}
      {/* room for the fixed cart bar */}
      <div className={style.spacer} />
    </BuyerPage>
  );
}

function Section({ id, section, store }) {
  const Block = BLOCKS[section.type];
  return Block ? <Block id={id} section={section} store={store} /> : null;
}

function Heading({ children, action }) {
  return (
    <div className={style.sectionHead}>
      <h2 className={style.sectionTitle}>{children}</h2>
      {action}
    </div>
  );
}

function Picture({ src, className }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={className} loading="lazy" />;
}

// the big opening block, followed by what a buyer wants to know first
function Hero({ id, section, store }) {
  const categories = [...new Set(store.products.map((p) => p.category))];
  const facts = [
    {
      icon: "truck",
      text:
        store.deliveryFee > 0
          ? `Delivery ${formatPrice(store.deliveryFee)}`
          : "Free delivery",
    },
    { icon: "shield", text: "Pay on delivery" },
    { icon: "chat", text: "Order on WhatsApp" },
    ...(store.verified ? [{ icon: "check-small", text: "Verified seller" }] : []),
  ];

  return (
    <>
      <section
        id={id}
        className={`${style.hero} ${section.image ? style.heroPhoto : ""}`}
      >
        {section.image && (
          <Picture src={section.image} className={style.heroImage} />
        )}
        <div className={style.heroText}>
          <h1 className={style.heroTitle}>{section.title || store.name}</h1>
          <p className={style.heroSub}>
            {section.text ||
              [categories.join(", "), store.location]
                .filter(Boolean)
                .join(" from ")}
          </p>
          <a href="#products" className={style.heroButton}>
            {section.button || "Shop now"}
          </a>
        </div>
      </section>
      <ul className={style.facts}>
        {facts.map((fact) => (
          <li key={fact.text}>
            <Icon name={fact.icon} size={18} />
            {fact.text}
          </li>
        ))}
      </ul>
    </>
  );
}

function Products({ id, section, store }) {
  return (
    <section id={id} className={style.section}>
      {store.products.length === 0 ? (
        <p className={style.empty}>
          This store hasn’t added any products yet.
        </p>
      ) : (
        <ProductList
          products={store.products}
          storeSlug={store.slug}
          layout={store.brand.theme.layout}
          title={section.title}
        />
      )}
    </section>
  );
}

function Featured({ id, section, store }) {
  const picked = (section.products ?? [])
    .map((pid) => store.products.find((p) => String(p.id) === pid))
    .filter(Boolean);
  if (picked.length === 0) return null;
  return (
    <section id={id} className={style.section}>
      <ProductList
        products={picked}
        storeSlug={store.slug}
        title={section.title || "Featured"}
        bare
      />
    </section>
  );
}

function Story({ id, section }) {
  if (!section.title && !section.text && !section.image) return null;
  return (
    <section
      id={id}
      className={`${style.section} ${section.image ? style.story : ""}`}
    >
      {section.image && (
        <Picture src={section.image} className={style.storyImage} />
      )}
      <div className={style.prose}>
        {section.title && (
          <h2 className={style.sectionTitle}>{section.title}</h2>
        )}
        {section.text && <p>{section.text}</p>}
      </div>
    </section>
  );
}

function Gallery({ id, section }) {
  const pictures = (section.items ?? []).filter((item) => item.image);
  if (pictures.length === 0) return null;
  return (
    <section id={id} className={style.section}>
      {section.title && <Heading>{section.title}</Heading>}
      <div className={style.gallery}>
        {pictures.map((item) => (
          <Picture key={item.image} src={item.image} />
        ))}
      </div>
    </section>
  );
}

function Questions({ id, section }) {
  const asked = (section.items ?? []).filter((item) => item.title);
  if (asked.length === 0) return null;
  return (
    <section id={id} className={style.section}>
      <Heading>{section.title || "Questions and answers"}</Heading>
      <div className={style.faq}>
        {asked.map((item, i) => (
          <details key={i}>
            <summary>{item.title}</summary>
            <p>{item.text}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

// ratings, reviews and the badge show on every plan: buyers rely on them
function Reviews({ id, section, store }) {
  const { rating, orders, onTime } = store.stats;
  return (
    <section id={id} className={style.section}>
      <Heading
        action={
          <Link href={`/store/${store.slug}/reviews`} className={style.seeAll}>
            See all reviews
          </Link>
        }
      >
        {section.title || "What buyers say"}
      </Heading>
      <p className={style.score}>
        <b>{rating ? `★ ${rating} / 5` : "New store"}</b>
        <span>
          {orders} {orders === 1 ? "order" : "orders"} delivered
          {onTime !== null && `, ${onTime}% on time`}
        </span>
      </p>
      {store.reviews.length > 0 && (
        <div className={style.reviews}>
          {store.reviews.slice(0, 3).map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              storeName={store.name}
              compact
            />
          ))}
        </div>
      )}
    </section>
  );
}

function Contact({ id, section, store }) {
  return (
    <section id={id} className={`${style.section} ${style.contact}`}>
      <h2 className={style.sectionTitle}>{section.title || "Talk to us"}</h2>
      <p>
        {section.text ||
          `Ask about sizes, delivery or anything else. ${store.name} is in ${store.location}.`}
      </p>
      <div className={style.contactActions}>
        <StoreActions
          storeName={store.name}
          slug={store.slug}
          whatsappNumber={store.whatsappNumber}
        />
      </div>
      {BOT_NUMBER && (
        <a
          href={`https://wa.me/${BOT_NUMBER}?text=${encodeURIComponent(`shop ${store.slug}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={style.seeAll}
        >
          Shop this store inside WhatsApp
        </a>
      )}
    </section>
  );
}

function Text({ id, section }) {
  return <Story id={id} section={{ ...section, image: "" }} />;
}

const BLOCKS = {
  hero: Hero,
  products: Products,
  featured: Featured,
  story: Story,
  gallery: Gallery,
  text: Text,
  faq: Questions,
  reviews: Reviews,
  contact: Contact,
};
