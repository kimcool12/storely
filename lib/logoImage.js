const MARKER = "/store-logos/";

// public URL -> path inside the bucket (used to delete old logos)
export function logoPath(url) {
  if (!url) return null;
  const i = url.indexOf(MARKER);
  return i < 0 ? null : decodeURIComponent(url.slice(i + MARKER.length));
}

// centre-crop to a square and save as a small PNG (keeps transparency)
export async function squareLogo(file, size = 256) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  if (side < 200) {
    bitmap.close?.();
    throw new Error("TOO_SMALL");
  }

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  canvas
    .getContext("2d")
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
  bitmap.close?.();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("resize failed"))),
      "image/png",
    );
  });
}
