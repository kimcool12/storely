import { normalizeHex, BRAND_GREEN } from "@/lib/branding";

// The look a store saved. The API leaves it all out for free plans, and leaves
// out the built pages unless the store is on Business.
export function toBrand({
  slug,
  name,
  logoUrl,
  color,
  theme,
  plan = "free",
  city = "",
  whatsappNumber = "",
}) {
  const paid = plan !== "free";
  const shown = { ...((paid && theme) || {}) };
  if (plan !== "business") {
    delete shown.sections;
    delete shown.loader;
    delete shown.header;
  }
  return {
    slug,
    name,
    city,
    whatsappNumber,
    logoUrl: logoUrl ?? "",
    color: normalizeHex(color) ?? BRAND_GREEN,
    plan,
    paid,
    theme: shown,
  };
}

export const SOCIALS = [
  { key: "instagram", label: "Instagram", url: "https://instagram.com/" },
  { key: "tiktok", label: "TikTok", url: "https://tiktok.com/@" },
  { key: "x", label: "X", url: "https://x.com/" },
];

// The blocks a Business store can build its page from.
export const SECTION_TYPES = {
  hero: { label: "Big banner", hint: "A headline, a picture and a button" },
  products: { label: "All products", hint: "Your catalogue, with search" },
  featured: { label: "Featured products", hint: "A few you pick yourself" },
  story: { label: "Picture and text", hint: "Your story, or an offer" },
  gallery: { label: "Picture gallery", hint: "Up to 8 pictures" },
  text: { label: "Text", hint: "A heading and a paragraph" },
  faq: { label: "Questions and answers", hint: "Delivery, sizes, returns" },
  reviews: { label: "Reviews", hint: "What buyers said" },
  contact: { label: "Contact", hint: "WhatsApp, city and sharing" },
};

// The standard page, used until a Business store builds its own.
export function sectionsFor(theme) {
  if (theme.sections?.length) {
    // what buyers said is always on the page
    return theme.sections.some((s) => s.type === "reviews")
      ? theme.sections
      : [...theme.sections, { type: "reviews" }];
  }
  return [
    {
      type: "hero",
      title: theme.headline,
      image: theme.banner,
    },
    { type: "products" },
    ...(theme.about
      ? [{ type: "text", title: "About us", text: theme.about }]
      : []),
    { type: "reviews" },
    { type: "contact" },
  ];
}

// The links across the top of a store.
export function navFor(brand) {
  const sections = sectionsFor(brand.theme);
  const links = [{ href: `/store/${brand.slug}#products`, label: "Shop" }];
  sections.forEach((s, i) => {
    if (s.hidden || !["story", "faq", "gallery", "text"].includes(s.type)) return;
    const label = s.title || SECTION_TYPES[s.type].label;
    if (links.length < 4) {
      links.push({ href: `/store/${brand.slug}#s-${i}`, label });
    }
  });
  links.push({ href: `/store/${brand.slug}/reviews`, label: "Reviews" });
  return links;
}
