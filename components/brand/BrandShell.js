"use client";
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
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

function readMode() {
  try {
    return localStorage.getItem(KEY) || "light";
  } catch {
    return "light";
  }
}

export default function BrandShell({ brand, children }) {
  const mode = useSyncExternalStore(subscribe, readMode, () => "light");
  const [open, setOpen] = useState(false);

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
        className={styles.shell}
        data-mode={mode}
        style={{ "--brand": brand?.color }}
      >
        {children}

        <footer className={styles.footer}>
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
            Created with Storely
          </Link>
        </footer>
      </div>
    </BrandContext.Provider>
  );
}
