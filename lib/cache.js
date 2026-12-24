"use client";
// What the dashboard has already loaded. A screen shows its last answer at once
// and asks again in the background. Any save makes every screen ask again.
import { useEffect, useSyncExternalStore } from "react";
import { api, onWrite } from "@/lib/api";

const STORE = "storely-cache:";
const entries = new Map(); // path -> { data, text, error, version }
const listeners = new Map(); // path -> screens showing it
const inflight = new Map();
let version = 0; // goes up with every save

function publish(path, entry) {
  entries.set(path, entry);
  listeners.get(path)?.forEach((tell) => tell());
}

function read(path) {
  if (!entries.has(path)) {
    let entry;
    try {
      const text = sessionStorage.getItem(STORE + path);
      // from before a reload: fine to show, but not yet confirmed
      if (text) entry = { data: JSON.parse(text), text, version: -1 };
    } catch {}
    entries.set(path, entry);
  }
  return entries.get(path);
}

export function load(path) {
  if (inflight.has(path)) return inflight.get(path);
  const asked = version;
  const request = api(path)
    .then(
      (data) => {
        if (asked !== version) return; // a save overtook this answer
        const text = JSON.stringify(data);
        const old = read(path);
        // keep the same object when nothing changed, so screens don't reset
        const same = old?.text === text;
        publish(path, { data: same ? old.data : data, text, version: asked });
        try {
          sessionStorage.setItem(STORE + path, text);
        } catch {}
      },
      (error) => {
        if (asked === version) publish(path, { ...read(path), error });
      },
    )
    .finally(() => {
      if (inflight.get(path) === request) inflight.delete(path);
    });
  inflight.set(path, request);
  return request;
}

export function revalidateAll() {
  version++;
  inflight.clear();
  for (const [path, screens] of listeners) if (screens.size) load(path);
}

// someone else may be logging in: forget everything
export function clearCache() {
  version++;
  inflight.clear();
  entries.clear();
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(STORE))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {}
}

onWrite((path) => {
  if (path.startsWith("/auth/")) clearCache();
  else if (path !== "/notifications/read") revalidateAll();
});

// { data, error, confirmed }. confirmed: the server has answered since the last save.
export function useData(path) {
  const entry = useSyncExternalStore(
    (tell) => {
      if (!listeners.has(path)) listeners.set(path, new Set());
      listeners.get(path).add(tell);
      return () => listeners.get(path).delete(tell);
    },
    () => read(path),
    () => undefined,
  );

  useEffect(() => {
    load(path);
  }, [path]);

  return {
    data: entry?.data,
    error: entry?.error,
    confirmed: entry?.version === version && !entry?.error,
  };
}
