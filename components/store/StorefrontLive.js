"use client";
import { useEffect, useState } from "react";
import BrandShell from "@/components/brand/BrandShell";
import Storefront from "@/components/store/Storefront";
import { toBrand } from "@/lib/storeBrand";
import { api } from "@/lib/api";

// The public store page. Inside the design editor's frame it also redraws with
// the choices that have not been saved yet.
export default function StorefrontLive({ store }) {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    const framed = window.parent !== window;
    if (!framed || !window.location.search.includes("preview")) return;

    function onMessage(event) {
      if (
        event.origin === window.location.origin &&
        event.source === window.parent &&
        event.data?.type === "storely-design"
      ) {
        setDraft(event.data.design);
      }
    }
    // a tap on a link would leave the preview
    function stay(event) {
      if (event.target.closest("a")) event.preventDefault();
    }

    window.addEventListener("message", onMessage);
    document.addEventListener("click", stay, true);
    window.parent.postMessage(
      { type: "storely-preview-ready" },
      window.location.origin,
    );
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", stay, true);
    };
  }, []);

  // one visit per buyer per browser session, for the admin's usage figures
  useEffect(() => {
    if (window.location.search.includes("preview")) return;
    const key = `storely-visit:${store.slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    api(`/public/stores/${store.slug}/visit`, { method: "POST" }).catch(
      () => {},
    );
  }, [store.slug]);

  const shown = draft
    ? {
        ...store,
        name: draft.name,
        brand: toBrand({
          slug: store.slug,
          name: draft.name,
          logoUrl: draft.logoUrl,
          color: draft.color,
          theme: draft.theme,
          plan: draft.plan,
          city: store.brand.city,
          whatsappNumber: store.brand.whatsappNumber,
        }),
      }
    : store;

  return (
    <BrandShell brand={shown.brand} preview={Boolean(draft)}>
      <Storefront store={shown} />
    </BrandShell>
  );
}
