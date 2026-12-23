import { normalizeHex, TEAL } from "@/lib/branding";

// The look a store saved on its Appearance page.
export async function getStoreBrand(supabase, slug) {
  const { data, error } = await supabase
    .from("stores")
    .select("name, logo_url, brand_color")
    .eq("slug", slug)
    .maybeSingle();

  if (error) console.error("store brand query failed:", error);
  if (!data) return null;

  return {
    slug,
    name: data.name,
    logoUrl: data.logo_url ?? "",
    color: normalizeHex(data.brand_color) ?? TEAL,
    // stores that never saved a look keep the Storely logo
    custom: Boolean(data.logo_url || data.brand_color),
  };
}
