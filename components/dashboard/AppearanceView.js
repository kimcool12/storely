"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import { api, uploadPhoto } from "@/lib/api";
import {
  SWATCHES,
  BRAND_GREEN,
  contrastWithWhite,
  normalizeHex,
} from "@/lib/branding";
import { squareLogo } from "@/lib/logoImage";
import { resizeImage } from "@/lib/productImage";
import { SOCIALS } from "@/lib/storeBrand";
import StorePreview from "./StorePreview";
import styles from "./AppearanceView.module.scss";

const CHOICES = [
  {
    key: "layout",
    label: "Product layout",
    options: [
      ["", "Grid"],
      ["list", "List"],
    ],
  },
  {
    key: "font",
    label: "Lettering",
    options: [
      ["", "Bold"],
      ["modern", "Modern"],
      ["classic", "Classic"],
      ["friendly", "Friendly"],
    ],
  },
  {
    key: "corners",
    label: "Corners",
    options: [
      ["", "Rounded"],
      ["soft", "Soft"],
      ["square", "Square"],
    ],
  },
  {
    key: "background",
    label: "Background",
    options: [
      ["", "White"],
      ["tinted", "Tinted"],
      ["dark", "Dark"],
    ],
  },
];

const WORDS = [
  ["announcement", "Announcement bar", 120, "Free delivery this week"],
  ["headline", "Headline", 80, "New arrivals are in"],
  ["about", "About your business", 500, "What you sell and why buyers like it"],
  ["footer_note", "Footer line", 120, "Open Monday to Saturday, 9am to 6pm"],
];

// a picture chosen but not uploaded yet, as an address the page can show
function useLocalUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ""), [blob]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

export default function AppearanceView({ store, stores, paid }) {
  const router = useRouter();

  const startColor = normalizeHex(store.brand_color) ?? BRAND_GREEN;
  const [name, setName] = useState(store.name);
  const [color, setColor] = useState(startColor);
  const [hexText, setHexText] = useState(startColor.slice(1));
  const [logoUrl, setLogoUrl] = useState(store.logo_url ?? "");
  const [greeting, setGreeting] = useState(store.greeting ?? "");
  const [newLogo, setNewLogo] = useState(null);
  const [theme, setTheme] = useState(store.theme ?? {});
  const [newBanner, setNewBanner] = useState(null);
  const [view, setView] = useState("design"); // which half a phone shows
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [locked, setLocked] = useState(!paid);

  const logoPreview = useLocalUrl(newLogo);
  const bannerPreview = useLocalUrl(newBanner);

  const shownLogo = logoPreview || logoUrl;
  const initial = name.trim().slice(0, 1).toUpperCase() || "S";
  const ratio = contrastWithWhite(color);
  const goodContrast = ratio >= 4.5;
  const valid = name.trim() !== "" && goodContrast;
  const shownBanner = bannerPreview || theme.banner || "";
  const design = useMemo(
    () => ({
      name: name.trim() || store.name,
      color,
      logoUrl: shownLogo,
      theme: { ...theme, banner: shownBanner },
      plan: store.plan,
    }),
    [name, store.name, store.plan, color, shownLogo, theme, shownBanner],
  );

  function set(key, value) {
    setTheme((t) => ({ ...t, [key]: value }));
    setSaved(false);
  }

  async function onPickBanner(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }
    try {
      setNewBanner(await resizeImage(file, 1600));
      setError("");
      setSaved(false);
    } catch {
      setError("We couldn’t read that image. Try another one.");
    }
  }

  function removeBanner() {
    setNewBanner(null);
    set("banner", "");
  }

  function pickColor(hex) {
    setColor(hex);
    setHexText(hex.slice(1));
    setSaved(false);
  }

  function onHexChange(value) {
    const text = value
      .replace(/[^0-9a-fA-F]/g, "")
      .slice(0, 6)
      .toUpperCase();
    setHexText(text);
    setSaved(false);
    if (text.length === 6) setColor(`#${text}`);
  }

  async function onPickLogo(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }

    try {
      setNewLogo(await squareLogo(file));
      setError("");
      setSaved(false);
    } catch (err) {
      setError(
        err.message === "TOO_SMALL"
          ? "That image is too small. Use at least 200 × 200 px."
          : "We couldn’t read that image. Try another one.",
      );
    }
  }

  function removeLogo() {
    setNewLogo(null);
    setLogoUrl("");
    setSaved(false);
  }

  async function save(e) {
    e.preventDefault();
    if (!valid || busy) return;

    setBusy(true);
    setError("");
    setSaved(false);

    let nextLogo = logoUrl;
    const nextTheme = { ...theme };
    try {
      if (newLogo) nextLogo = await uploadPhoto(store.id, newLogo);
      if (newBanner) nextTheme.banner = await uploadPhoto(store.id, newBanner);
      await api(`/stores/${store.id}`, {
        method: "PATCH",
        body: {
          name: name.trim(),
          brand_color: color,
          logo_url: nextLogo,
          greeting: greeting.trim(),
          theme: nextTheme,
        },
      });
    } catch (problem) {
      setBusy(false);
      if (problem.code === "plan") setLocked(true);
      else setError(problem.message);
      return;
    }

    setBusy(false);
    setNewLogo(null);
    setLogoUrl(nextLogo);
    setNewBanner(null);
    setTheme(nextTheme);
    setSaved(true);
  }

  const topBar = (
    <div className={styles.topbar}>
      <Link
        href={`/dashboard/profile/store/${store.slug}`}
        className={styles.back}
        aria-label="Go back"
      >
        <Icon name="back" size={24} />
      </Link>
      <h1 className={styles.heading}>Design your store</h1>
    </div>
  );

  if (locked) {
    return (
      <>
        {topBar}
        <section className={styles.lockCard}>
          <p className={styles.lockTitle}>Your own store design is a paid feature</p>
          <p className={styles.lockText}>
            Make your store link look like your own website: your name and logo,
            your colours, a banner, your words and your social pages. It is
            included on every paid plan.
          </p>
          <Button href="/pricing" size="large" full>
            See plans
          </Button>
        </section>
      </>
    );
  }

  return (
    <div className={styles.editor} data-view={view}>
      <div className={styles.head}>
        {topBar}
        <div className={styles.tabs} role="tablist">
          {[
            ["design", "Design"],
            ["preview", "Preview"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={view === id ? styles.segmentOn : styles.segment}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <form className={styles.form} onSubmit={save} noValidate>

      <label className={styles.editing}>
        <Icon name="store" size={16} />
        <span className={styles.editingText}>Editing {store.name}</span>
        <Icon name="down" size={16} />
        {stores.length > 1 && (
          <select
            className={styles.editingSelect}
            value={store.slug}
            aria-label="Store"
            onChange={(e) =>
              router.push(
                `/dashboard/profile/store/${e.target.value}/appearance`,
              )
            }
          >
            {stores.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </label>

      <Link
        href={`/dashboard/profile/store/${store.slug}/builder`}
        className={styles.editing}
      >
        <Icon name="store" size={16} />
        <span className={styles.editingText}>
          Website builder: pages and loading screen
        </span>
        <Icon name="chev" size={16} />
      </Link>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Store logo</h2>
        <div className={styles.logoRow}>
          <span className={styles.logoTile} style={{ background: color }}>
            {shownLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownLogo} alt="Store logo" />
            ) : (
              initial
            )}
          </span>
          <div className={styles.logoActions}>
            <div className={styles.logoButtons}>
              <label className={styles.upload}>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className={styles.fileInput}
                  onChange={onPickLogo}
                />
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
                </svg>
                Upload logo
              </label>
              <button
                type="button"
                className={styles.remove}
                onClick={removeLogo}
                disabled={!shownLogo}
              >
                Remove
              </button>
            </div>
            <p className={styles.hint}>
              Square PNG or JPG, at least 200 × 200 px
            </p>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <label htmlFor="appearance-name" className={styles.fieldLabel}>
          Store name
        </label>
        <input
          id="appearance-name"
          className={styles.input}
          value={name}
          maxLength={80}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
        />
        <p className={styles.hint}>
          Shown at the top of your store instead of Storely.
        </p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Brand color</h2>
        <div
          className={styles.swatches}
          role="radiogroup"
          aria-label="Brand color"
        >
          {SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-checked={color === hex}
              aria-label={hex}
              onClick={() => pickColor(hex)}
              className={`${styles.swatch} ${color === hex ? styles.swatchOn : ""}`}
              style={{ "--swatch": hex }}
            >
              <span className={styles.swatchDot} style={{ background: hex }} />
            </button>
          ))}
        </div>

        <label htmlFor="appearance-hex" className={styles.fieldLabel}>
          Custom color
        </label>
        <div className={styles.hexBox}>
          <span className={styles.hash}>#</span>
          <input
            id="appearance-hex"
            className={styles.hexInput}
            value={hexText}
            maxLength={6}
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => onHexChange(e.target.value)}
          />
        </div>

        <span
          className={`${styles.contrast} ${goodContrast ? styles.contrastOk : styles.contrastBad}`}
        >
          {goodContrast
            ? "✓ Good contrast with white text"
            : "Too light for white text. Pick a darker color."}
        </span>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Layout and style</h2>
        {CHOICES.map((choice) => (
          <div key={choice.key} className={styles.choice}>
            <p className={styles.fieldLabel}>{choice.label}</p>
            <div
              className={styles.segments}
              role="radiogroup"
              aria-label={choice.label}
            >
              {choice.options.map(([value, label]) => {
                const on = (theme[choice.key] ?? "") === value;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={on ? styles.segmentOn : styles.segment}
                    onClick={() => set(choice.key, value)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Banner picture</h2>
        {shownBanner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shownBanner} alt="Your banner" className={styles.banner} />
        )}
        <div className={styles.logoButtons}>
          <label className={styles.upload}>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className={styles.fileInput}
              onChange={onPickBanner}
            />
            {shownBanner ? "Change banner" : "Upload banner"}
          </label>
          <button
            type="button"
            className={styles.remove}
            onClick={removeBanner}
            disabled={!shownBanner}
          >
            Remove
          </button>
        </div>
        <p className={styles.hint}>A wide picture works best.</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Your words</h2>
        {WORDS.map(([key, label, max, example]) => {
          const Field = key === "about" ? "textarea" : "input";
          return (
            <label key={key} className={styles.choice}>
              <span className={styles.fieldLabel}>{label}</span>
              <Field
                className={key === "about" ? styles.area : styles.input}
                value={theme[key] ?? ""}
                maxLength={max}
                placeholder={example}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          );
        })}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Social pages</h2>
        {SOCIALS.map((social) => (
          <label key={social.key} className={styles.choice}>
            <span className={styles.fieldLabel}>{social.label} username</span>
            <input
              className={styles.input}
              value={theme[social.key] ?? ""}
              maxLength={31}
              placeholder="yourstore"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) =>
                set(social.key, e.target.value.replace(/[^A-Za-z0-9_.@]/g, ""))
              }
            />
          </label>
        ))}
      </section>

      <section className={styles.card}>
        <label htmlFor="appearance-greeting" className={styles.fieldLabel}>
          WhatsApp bot greeting
        </label>
        <input
          id="appearance-greeting"
          className={styles.input}
          value={greeting}
          maxLength={300}
          placeholder="Welcome! What would you like today?"
          onChange={(e) => {
            setGreeting(e.target.value);
            setSaved(false);
          }}
        />
        <p className={styles.hint}>
          Buyers see this when they open your store in WhatsApp.
        </p>
      </section>

      <div className={styles.banner}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        <p>
          Only your public store changes. Buyers can switch between light and
          dark. Your ratings, reviews and Verified badge always show, so buyers
          can trust the page.
        </p>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className={styles.success} role="status">
          Saved. Your store shows the new design within a few seconds.
        </p>
      )}

      <Button type="submit" size="large" full disabled={!valid || busy}>
        {busy ? "Saving..." : "Save changes"}
      </Button>
      <Button
        size="large"
        variant="secondary"
        full
        onClick={() => {
          pickColor(BRAND_GREEN);
          setNewBanner(null);
          // the pages built in the website builder stay
          setTheme(({ sections, header, loader }) => ({
            sections,
            header,
            loader,
          }));
        }}
      >
        Reset to the standard design
      </Button>
      </form>
      <div className={styles.side}>
        <StorePreview slug={store.slug} design={design} />
      </div>
    </div>
  );
}
