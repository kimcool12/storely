export const RATING_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

// 2026-12-20T... -> "20 Dec 2026"
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
