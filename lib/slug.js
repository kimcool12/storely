export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cleanSlug(text) {
  return text.toLowerCase().replace(/[^a-z0-9-]/g, "");
}
