import { connection } from "next/server";
import { fetchStoreBySlug } from "@/lib/stores";
import StorefrontLive from "@/components/store/StorefrontLive";
import style from "@/components/store/Storefront.module.scss";

// the preview people see when the link is shared on WhatsApp
export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const store = await fetchStoreBySlug(slug);

  // a paid store is its own website: its name alone, and its own picture
  const { paid, logoUrl, theme } = store.brand;
  const title = paid ? store.name : `${store.name} | Storely`;
  const description =
    theme.headline || `Shop ${store.name} in ${store.location} and order on WhatsApp.`;
  const image = theme.banner || (paid && logoUrl);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: paid ? store.name : "Storely",
      type: "website",
      ...(image && { images: [image] }),
    },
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

  return <StorefrontLive store={store} />;
}
