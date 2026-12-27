import { normalizeHex, BRAND_GREEN } from "@/lib/branding";

// The look a store saved on its design page. The API leaves it all out for free
// plans.
export function toBrand({ slug, name, logoUrl, color, theme, paid = false }) {
  return {
    slug,
    name,
    logoUrl: logoUrl ?? "",
    color: normalizeHex(color) ?? BRAND_GREEN,
    paid,
    theme: (paid && theme) || {},
    // paid stores always carry their own name; others keep the Storely logo
    custom: Boolean(paid || logoUrl || color),
  };
}

export const SOCIALS = [
  { key: "instagram", label: "Instagram", url: "https://instagram.com/" },
  { key: "tiktok", label: "TikTok", url: "https://tiktok.com/@" },
  { key: "x", label: "X", url: "https://x.com/" },
];
