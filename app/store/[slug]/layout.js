import { Suspense } from "react";
import { connection } from "next/server";
import { fetchLoaderBrand } from "@/lib/stores";
import { BrandLoaderProvider } from "@/components/loader/LoaderBrand";
import StoreLoader from "@/components/loader/StoreLoader";

// a paid store's tab and link previews carry its own name, not Storely's
export async function generateMetadata({ params }) {
  await connection();
  const { slug } = await params;
  const brand = await fetchLoaderBrand(slug);
  if (!brand || brand.plan === "free") return {};
  return {
    title: brand.name,
    description: `Shop ${brand.name} online.`,
    openGraph: { title: brand.name, siteName: brand.name, type: "website" },
  };
}

// the store's brand arrives first, so the loading screen can already wear it
async function Branded({ params, children }) {
  await connection();
  const { slug } = await params;
  const brand = await fetchLoaderBrand(slug);
  return <BrandLoaderProvider brand={brand}>{children}</BrandLoaderProvider>;
}

export default function StoreLayout({ params, children }) {
  return (
    <Suspense fallback={<StoreLoader />}>
      <Branded params={params}>{children}</Branded>
    </Suspense>
  );
}
