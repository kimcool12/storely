import { normalizeHex, TEAL } from "@/lib/branding";

// The look a store saved on its Appearance page. The API leaves the logo and
// colour out for free plans.
export function toBrand({ slug, name, logoUrl, color }) {
  return {
    slug,
    name,
    logoUrl: logoUrl ?? "",
    color: normalizeHex(color) ?? TEAL,
    // stores that never saved a look keep the Storely logo
    custom: Boolean(logoUrl || color),
  };
}
