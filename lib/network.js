const DEFAULT_MS = 20000; // normal requests
const UPLOAD_MS = 45000; // photo uploads get longer

export const NETWORK_MESSAGE =
  "Network timeout 😕 Check your connection and try again.";

// gives up on a request that takes too long
export function fetchWithTimeout(input, init = {}, { upload = false } = {}) {
  return fetch(input, {
    ...init,
    signal: AbortSignal.timeout(upload ? UPLOAD_MS : DEFAULT_MS),
  });
}
