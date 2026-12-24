export const BRAND_GREEN = "#0b7a4b";

export const SWATCHES = [
  "#0b7a4b",
  "#141414",
  "#1E7A4F",
  "#2563EB",
  "#B42318",
  "#C2410C",
  "#7C3AED",
  "#DB2777",
];

// "0f6" / "#0b7a4b" -> "#0b7a4b", or null when it isn't a colour
export function normalizeHex(input) {
  let v = String(input ?? "")
    .trim()
    .replace(/^#/, "")
    .toUpperCase();
  if (/^[0-9A-F]{3}$/.test(v))
    v = v
      .split("")
      .map((c) => c + c)
      .join("");
  return /^[0-9A-F]{6}$/.test(v) ? `#${v}` : null;
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// how readable white text is on this colour (4.5 or more is good)
export function contrastWithWhite(hex) {
  return 1.05 / (luminance(hex) + 0.05);
}
