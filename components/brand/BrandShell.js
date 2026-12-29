"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { SOCIALS } from "@/lib/storeBrand";
import { classic, friendly } from "./fonts";
import styles from "./BrandShell.module.scss";

const BrandContext = createContext(null);
export const useBrand = () => useContext(BrandContext);

const KEY = "storely-display";
const EVENT = "storely-display-change";
const MODES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "auto", label: "Match my device" },
];

function subscribe(onChange) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// "" until the buyer picks one, so the store's own choice applies
function readMode() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

// a paid store's pages carry its name and logo in the browser tab
function useOwnTab(brand) {
  const name = brand?.paid ? brand.name : "";
  const icon = brand?.paid ? brand.logoUrl : "";

  useEffect(() => {
    if (!name) return;
    if (!document.title.startsWith(name)) document.title = name;
    if (!icon) return;
    const links = [...document.querySelectorAll('link[rel~="icon"]')];
    const before = links.map((link) => link.getAttribute("href"));
    links.forEach((link) => link.setAttribute("href", icon));
    return () =>
      links.forEach((link, i) => link.setAttribute("href", before[i]));
  }, [name, icon]);
}

export default function BrandShell({ brand, preview = false, children }) {
  const chosen = useSyncExternalStore(subscribe, readMode, () => "");
  const [open, setOpen] = useState(false);
  useOwnTab(preview ? null : brand);

  const theme = brand?.theme ?? {};
  const standard = theme.background === "dark" ? "dark" : "light";
  const mode = (!preview && chosen) || standard;
  const socials = SOCIALS.filter((s) => theme[s.key]);

  function choose(id) {
    try {
      localStorage.setItem(KEY, id);
      window.dispatchEvent(new Event(EVENT));
    } catch {}
    setOpen(false);
  }

  return (
    <BrandContext.Provider value={brand}>
      <div
        className={`${styles.shell} ${classic.variable} ${friendly.variable}`}
        data-mode={mode}
        data-background={theme.background}
        data-corners={theme.corners}
        data-font={theme.font}
        style={{ "--brand": brand?.color }}
      >
        {theme.announcement && (
          <p className={styles.announcement}>{theme.announcement}</p>
        )}

        {children}

        <footer className={styles.footer}>
          {socials.length > 0 && (
            <ul className={styles.socials}>
              {socials.map((s) => (
                <li key={s.key}>
                  <a
                    href={s.url + theme[s.key]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {theme.footer_note && (
            <p className={styles.note}>{theme.footer_note}</p>
          )}

          <button
            type="button"
            className={styles.display}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            Display
          </button>

          {open && (
            <div
              className={styles.sheet}
              role="radiogroup"
              aria-label="Display"
            >
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  className={styles.option}
                  onClick={() => choose(m.id)}
                >
                  {m.label}
                  {mode === m.id && <span aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>
          )}

          <Link href="/" className={styles.made}>
            {brand?.paid ? "Powered by Storely" : "Created with Storely"}
          </Link>
        </footer>
      </div>
    </BrandContext.Provider>
  );
}
