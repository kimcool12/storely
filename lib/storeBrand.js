import { normalizeHex, BRAND_GREEN } from "@/lib/branding";

// The look a store saved on its Appearance page. The API leaves the logo and
// colour out for free plans.
export function toBrand({ slug, name, logoUrl, color }) {
  return {
    slug,
    name,
    logoUrl: logoUrl ?? "",
    color: normalizeHex(color) ?? BRAND_GREEN,
    // stores that never saved a look keep the Storely logo
    custom: Boolean(logoUrl || color),
  };
}
