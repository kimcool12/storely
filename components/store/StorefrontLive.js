"use client";
import { useEffect, useState } from "react";
import BrandShell from "@/components/brand/BrandShell";
import Storefront from "@/components/store/Storefront";
import { toBrand } from "@/lib/storeBrand";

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
          paid: true,
        }),
      }
    : store;

  return (
    <BrandShell brand={shown.brand} preview={Boolean(draft)}>
      <Storefront store={shown} />
    </BrandShell>
  );
}
