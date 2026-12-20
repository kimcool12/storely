export const RATING_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

// public link of a review photo
export function reviewPhotoUrl(path) {
  if (!path) return "";
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/review-images/${path}`;
}

// 2026-12-20T... -> "20 Dec 2026"
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
