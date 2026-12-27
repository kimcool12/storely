// Calls to the Go API from the browser.
import { fetchWithTimeout, NETWORK_MESSAGE } from "@/lib/network";

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const writeListeners = new Set();
// told the path after anything is saved
export const onWrite = (tell) => writeListeners.add(tell);

// api("/stores", { method: "POST", body: {...} }) or { form: FormData }.
// Throws an ApiError whose message can be shown to the person.
export async function api(path, { method = "GET", body, form } = {}) {
  let res;
  try {
    res = await fetchWithTimeout(
      `/api${path}`,
      {
        method,
        // Buyers need today’s prices, so never reuse the browser’s older copy.
        cache: path.startsWith("/public/") ? "no-store" : "default",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: form ?? (body ? JSON.stringify(body) : undefined),
      },
      { upload: Boolean(form) },
    );
  } catch {
    throw new ApiError(0, "network", NETWORK_MESSAGE);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error ?? "server",
      data?.message ?? "Something went wrong. Please try again.",
    );
  }
  if (method !== "GET") writeListeners.forEach((tell) => tell(path));
  return data;
}

export async function uploadPhoto(storeId, blob) {
  const form = new FormData();
  form.append(
    "file",
    blob,
    blob.type === "image/png" ? "logo.png" : "photo.jpg",
  );
  const { url } = await api(`/stores/${storeId}/uploads`, {
    method: "POST",
    form,
  });
  return url;
}
