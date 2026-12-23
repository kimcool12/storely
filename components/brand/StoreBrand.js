import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStoreBrand } from "@/lib/storeBrand";
import BrandShell from "./BrandShell";

export default async function StoreBrand({ slug, params, children }) {
  await connection();
  const storeSlug = slug ?? (await params).slug;
  const supabase = await createClient();
  const brand = await getStoreBrand(supabase, storeSlug);

  return <BrandShell brand={brand}>{children}</BrandShell>;
}
