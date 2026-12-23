"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import { createClient } from "@/lib/supabase/client";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";
import {
  SWATCHES,
  TEAL,
  contrastWithWhite,
  normalizeHex,
} from "@/lib/branding";
import { logoPath, squareLogo } from "@/lib/logoImage";
import styles from "./AppearanceView.module.scss";

export default function AppearanceView({ store, stores, paid }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const startColor = normalizeHex(store.brand_color) ?? TEAL;
  const [name, setName] = useState(store.name);
  const [color, setColor] = useState(startColor);
  const [hexText, setHexText] = useState(startColor.slice(1));
  const [logoUrl, setLogoUrl] = useState(store.logo_url ?? "");
  const [newLogo, setNewLogo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [locked, setLocked] = useState(!paid);

  const logoPreview = useMemo(
    () => (newLogo ? URL.createObjectURL(newLogo) : ""),
    [newLogo],
  );
  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const shownLogo = logoPreview || logoUrl;
  const initial = name.trim().slice(0, 1).toUpperCase() || "S";
  const ratio = contrastWithWhite(color);
  const goodContrast = ratio >= 4.5;
  const valid = name.trim() !== "" && goodContrast;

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
    let uploadedPath = null;

    if (newLogo) {
      const path = `${store.id}/${crypto.randomUUID()}.png`;
      const { error: uploadError } = await supabase.storage
        .from("store-logos")
        .upload(path, newLogo, { contentType: "image/png" });

      if (uploadError) {
        setBusy(false);
        setError(
          isNetworkError(uploadError)
            ? NETWORK_MESSAGE
            : "We couldn’t upload the logo. Please try again.",
        );
        return;
      }

      uploadedPath = path;
      nextLogo = supabase.storage.from("store-logos").getPublicUrl(path)
        .data.publicUrl;
    }

    const { data, error: saveError } = await supabase
      .from("stores")
      .update({
        name: name.trim(),
        brand_color: color,
        logo_url: nextLogo || null,
      })
      .eq("id", store.id)
      .select("id");

    if (saveError || !data?.length) {
      if (uploadedPath) {
        supabase.storage.from("store-logos").remove([uploadedPath]);
      }
      setBusy(false);

      if (saveError?.message?.includes("branding_requires_paid_plan")) {
        setLocked(true);
      } else {
        setError(
          isNetworkError(saveError)
            ? NETWORK_MESSAGE
            : "We couldn’t save this. Please try again.",
        );
      }
      return;
    }

    // the old logo is no longer used
    const old = logoPath(store.logo_url);
    if (old && store.logo_url !== nextLogo) {
      supabase.storage.from("store-logos").remove([old]);
    }

    setBusy(false);
    setNewLogo(null);
    setLogoUrl(nextLogo);
    setSaved(true);
    router.refresh();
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
      <h1 className={styles.heading}>Store appearance</h1>
    </div>
  );

  if (locked) {
    return (
      <>
        {topBar}
        <section className={styles.lockCard}>
          <p className={styles.lockTitle}>Store appearance is a paid feature</p>
          <p className={styles.lockText}>
            Put your own logo, store name and brand colour at the top of your
            store. It is included on every paid plan.
          </p>
          <Button href="/pricing" size="large" full>
            See plans
          </Button>
        </section>
      </>
    );
  }

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      {topBar}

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

      <section className={styles.card}>
        <p className={styles.small}>Live preview</p>
        <div className={styles.previewBox}>
          <div className={styles.previewBar}>
            <span className={styles.previewLogo} style={{ background: color }}>
              {shownLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownLogo} alt="" />
              ) : (
                initial
              )}
            </span>
            <span className={styles.previewName}>
              {name.trim() || "Your store"}
            </span>
          </div>
          <div className={styles.previewControls}>
            <span
              className={styles.previewButton}
              style={{ background: color }}
            >
              Add to cart
            </span>
            <span className={styles.previewChip} style={{ background: color }}>
              All
            </span>
          </div>
        </div>
      </section>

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
          Your Storely dashboard keeps its own look. Only your public store
          changes. Buyers can switch between light and dark, but they can’t
          change your colors.
        </p>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className={styles.success} role="status">
          Saved. Your store now uses this look.
        </p>
      )}

      <Button type="submit" size="large" full disabled={!valid || busy}>
        {busy ? "Saving..." : "Save changes"}
      </Button>
      <Button
        size="large"
        variant="secondary"
        full
        onClick={() => pickColor(TEAL)}
      >
        Reset to Storely teal
      </Button>
    </form>
  );
}
