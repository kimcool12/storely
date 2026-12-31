"use client";
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import StoreLoader from "./StoreLoader";

const LoaderBrand = createContext(null);
const KEY = "storely-loader:";
const LAST = "storely-last-store";

// kept in the browser so the cart and order pages can show the right loader
function remember(brand) {
  try {
    localStorage.setItem(KEY + brand.slug, JSON.stringify(brand));
    localStorage.setItem(LAST, brand.slug);
  } catch {}
}

export function BrandLoaderProvider({ brand, children }) {
  useEffect(() => {
    if (brand) remember(brand);
  }, [brand]);
  return <LoaderBrand.Provider value={brand}>{children}</LoaderBrand.Provider>;
}

// for loading screens inside /store/<slug>
export function BrandedLoading() {
  return <StoreLoader brand={useContext(LoaderBrand)} />;
}

const never = () => () => {};

function saved(slug) {
  try {
    return localStorage.getItem(KEY + (slug || localStorage.getItem(LAST)));
  } catch {
    return null;
  }
}

// for pages outside /store: the loader of the store the buyer came from
export function RememberedLoading({ slug }) {
  const raw = useSyncExternalStore(never, () => saved(slug), () => null);
  return <StoreLoader brand={raw ? JSON.parse(raw) : null} />;
}
