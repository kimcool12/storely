"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { SOCIALS, navFor } from "@/lib/storeBrand";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import SiteHeader from "./SiteHeader";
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
        {/* free stores sit under Storely, and say so at the top */}
        {brand && !brand.paid && !preview && (
          <div className={styles.storely}>
            <Link href="/" className={styles.storelyMark}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/logo-mark-reversed.svg" alt="" />
              Storely
            </Link>
            <Link href="/signup">Create your own store</Link>
          </div>
        )}

        {theme.announcement && (
          <p className={styles.announcement}>{theme.announcement}</p>
        )}

        {brand && <SiteHeader brand={brand} />}

        {children}

        <footer className={styles.footer}>
          {brand && (
            <div className={styles.columns}>
              <div className={styles.about}>
                <p className={styles.footName}>{brand.name}</p>
                {theme.footer_note && <p>{theme.footer_note}</p>}
                {brand.city && <p>{brand.city}</p>}
              </div>
              <nav aria-label="Footer">
                <p className={styles.footHead}>Explore</p>
                {navFor(brand).map((link) => (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ))}
              </nav>
              <div>
                <p className={styles.footHead}>Contact</p>
                {brand.whatsappNumber && (
                  <a
                    href={buildWhatsAppLink(
                      brand.whatsappNumber,
                      `Hello ${brand.name}!`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
                {socials.map((social) => (
                  <a
                    key={social.key}
                    href={social.url + theme[social.key]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className={styles.base}>
            <Link href="/" className={styles.made}>
              {brand?.paid ? "Powered by Storely" : "Created with Storely"}
            </Link>
            <button
              type="button"
              className={styles.display}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              Display
            </button>
          </div>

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
        </footer>
      </div>
    </BrandContext.Provider>
  );
}
