const DEFAULT_MS = 20000; // normal requests
const UPLOAD_MS = 45000; // photo uploads get longer

export const NETWORK_MESSAGE =
  "Network timeout 😕 Check your connection and try again.";

// gives up on a request that takes too long
export function fetchWithTimeout(input, init = {}) {
  const url = typeof input === "string" ? input : (input?.url ?? String(input));
  const ms = url.includes("/storage/v1/") ? UPLOAD_MS : DEFAULT_MS;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, ms);

  if (init.signal) {
    if (init.signal.aborted) controller.abort();
    else {
      init.signal.addEventListener("abort", () => controller.abort(), {
        once: true,
      });
    }
  }

  return fetch(input, { ...init, signal: controller.signal })
    .catch((error) => {
      if (timedOut) throw new Error("NETWORK_TIMEOUT");
      throw error;
    })
    .finally(() => clearTimeout(timer));
}

// true when an error came from a bad or missing connection
export function isNetworkError(error) {
  if (!error) return false;
  const text = `${error.name ?? ""} ${error.message ?? ""}`;
  return (
    error.status === 0 ||
    /NETWORK_TIMEOUT|Failed to fetch|NetworkError|Load failed|fetch failed|AuthRetryableFetchError/i.test(
      text,
    )
  );
}
