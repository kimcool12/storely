const MARKER = "/product-images/";

// public URL -> path inside the bucket (used to delete old photos)
export function imagePath(url) {
  if (!url) return null;
  const i = url.indexOf(MARKER);
  return i < 0 ? null : decodeURIComponent(url.slice(i + MARKER.length));
}

// shrink a photo to 900px and re-save it as a small JPEG
export async function resizeImage(file, max = 900) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff"; // JPEG has no transparency
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("resize failed"))),
      "image/jpeg",
      0.82,
    );
  });
}
