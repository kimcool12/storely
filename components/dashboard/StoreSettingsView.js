"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import Input from "@/components/ui/Input/Input";
import { createClient } from "@/lib/supabase/client";
import { cleanSlug } from "@/lib/slug";
import { formatPhone, toWhatsAppNumber } from "@/lib/phone";
import { formatPrice } from "@/lib/formatPrice";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";
import styles from "./StoreSettingsView.module.scss";

const SITE = "storely.com";
const CATEGORIES = ["Fashion", "Gadgets", "Food", "Beauty", "Other"];

const ROWS = [
  { key: "name", label: "Store name" },
  { key: "slug", label: "Store link" },
  { key: "category", label: "Category" },
  { key: "city", label: "City" },
  { key: "delivery_fee", label: "Delivery fee" },
  { key: "whatsapp_number", label: "WhatsApp number for orders" },
];

function show(key, store) {
  if (key === "delivery_fee") return formatPrice(store.delivery_fee);
  if (key === "whatsapp_number") return formatPhone(store.whatsapp_number);
  return store[key];
}

function startDraft(key, store) {
  if (key === "delivery_fee") return String(store.delivery_fee);
  if (key === "whatsapp_number") return formatPhone(store.whatsapp_number);
  return store[key];
}

// returns { value } when the draft is fine, or { error }
function check(key, draft) {
  const text = draft.trim();
  switch (key) {
    case "name":
      return text ? { value: text } : { error: "Enter a store name." };
    case "city":
      return text ? { value: text } : { error: "Enter a city." };
    case "slug":
      return /^[a-z0-9-]{3,40}$/.test(text)
        ? { value: text }
        : { error: "Use 3 to 40 letters, numbers or hyphens." };
    case "category":
      return CATEGORIES.includes(text)
        ? { value: text }
        : { error: "Pick a category." };
    case "delivery_fee":
      return { value: Number(text.replace(/\D/g, "") || 0) };
    case "whatsapp_number": {
      const number = toWhatsAppNumber(text);
      return number.length >= 12 && number.length <= 15
        ? { value: number }
        : { error: "Enter a valid WhatsApp number." };
    }
    default:
      return { error: "Something went wrong." };
  }
}

export default function StoreSettingsView({
  store: initial,
  productCount,
  progress,
  plan,
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [store, setStore] = useState(initial);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [sheetError, setSheetError] = useState("");

  const matches =
    confirmText.trim().toLowerCase() === store.name.trim().toLowerCase();

  useEffect(() => {
    if (!sheetOpen) return;
    function onKey(e) {
      if (e.key === "Escape" && !deleting) setSheetOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen, deleting]);

  function openEditor(key) {
    setEditing(key);
    setDraft(startDraft(key, store));
    setError("");
  }

  async function save(e) {
    e.preventDefault();
    if (!editing || busy) return;

    const result = check(editing, draft);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (String(result.value) === String(store[editing])) {
      setEditing(null);
      return;
    }

    setBusy(true);
    setError("");

    const { data, error: saveError } = await supabase
      .from("stores")
      .update({ [editing]: result.value })
      .eq("id", store.id)
      .select("id");

    setBusy(false);

    if (saveError || !data?.length) {
      setError(
        isNetworkError(saveError)
          ? NETWORK_MESSAGE
          : saveError?.code === "23505"
            ? "That link is taken. Try another."
            : "We couldn’t save this. Please try again.",
      );
      return;
    }

    setStore({ ...store, [editing]: result.value });
    setEditing(null);
    if (editing === "slug") {
      router.replace(`/dashboard/profile/store/${result.value}`);
    }
    router.refresh();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/store/${store.slug}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  function openSheet() {
    setConfirmText("");
    setSheetError("");
    setSheetOpen(true);
  }

  async function deleteStore() {
    if (!matches || deleting) return;

    setDeleting(true);
    setSheetError("");

    // photos first: the storage rule needs the store to still exist
    try {
      const { data: files } = await supabase.storage
        .from("product-images")
        .list(store.id, { limit: 1000 });
      if (files?.length) {
        await supabase.storage
          .from("product-images")
          .remove(files.map((f) => `${store.id}/${f.name}`));
      }
    } catch {}

    const { data, error: deleteError } = await supabase
      .from("stores")
      .delete()
      .eq("id", store.id)
      .select("id");

    if (deleteError || !data?.length) {
      setDeleting(false);
      setSheetError(
        isNetworkError(deleteError)
          ? NETWORK_MESSAGE
          : "We couldn’t delete the store. Please try again.",
      );
      return;
    }

    router.push("/dashboard/profile");
    router.refresh();
  }

  function editor(key) {
    if (key === "category") {
      return (
        <div className={styles.chips} role="radiogroup" aria-label="Category">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={draft === item}
              onClick={() => setDraft(item)}
              className={`${styles.chip} ${draft === item ? styles.chipActive : ""}`}
            >
              {item}
            </button>
          ))}
        </div>
      );
    }

    const common = {
      size: "large",
      value: draft,
      autoFocus: true,
    };

    if (key === "slug") {
      return (
        <Input
          {...common}
          label="Store link"
          prefix={`${SITE}/store/`}
          onChange={(e) => setDraft(cleanSlug(e.target.value))}
          autoCapitalize="none"
          spellCheck={false}
          hint="Changing your link stops the old one from working."
        />
      );
    }
    if (key === "delivery_fee") {
      return (
        <Input
          {...common}
          label="Delivery fee"
          prefix="₦"
          inputMode="numeric"
          value={
            draft
              ? Number(draft.replace(/\D/g, "")).toLocaleString("en-NG")
              : ""
          }
          onChange={(e) =>
            setDraft(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          placeholder="0"
        />
      );
    }
    if (key === "whatsapp_number") {
      return (
        <Input
          {...common}
          label="WhatsApp number for orders"
          type="tel"
          inputMode="tel"
          onChange={(e) => setDraft(e.target.value)}
          placeholder="0803 000 0000"
        />
      );
    }
    return (
      <Input
        {...common}
        label={key === "name" ? "Store name" : "City"}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={80}
      />
    );
  }

  return (
    <>
      <div className={styles.topbar}>
        <Link
          href="/dashboard/profile"
          className={styles.back}
          aria-label="Go back"
        >
          <Icon name="back" size={24} />
        </Link>
        <h1 className={styles.heading}>Store settings</h1>
      </div>

      <section className={styles.header}>
        <div className={styles.avatar}>{store.name[0]?.toUpperCase()}</div>
        <div className={styles.headerInfo}>
          <p className={styles.storeName}>{store.name}</p>
          <p className={styles.storeLink}>
            {SITE}/store/{store.slug}
          </p>
          <span
            className={`${styles.pill} ${store.verified ? styles.pillOk : styles.pillWarn}`}
          >
            {store.verified ? "Verified" : "Not verified yet"}
          </span>
        </div>
      </section>

      <div className={styles.quick}>
        <Link
          href={`/dashboard/profile/store/${store.slug}/appearance`}
          className={styles.appearance}
        >
          <span className={styles.appearanceText}>
            <span className={styles.appearanceTitle}>Store appearance</span>
            <span className={styles.appearanceSub}>
              Logo, store name and brand color
            </span>
          </span>
          {plan === "free" && <span className={styles.proPill}>Paid plan</span>}
          <Icon name="chev" size={18} />
        </Link>
        <button type="button" className={styles.quickButton} onClick={copyLink}>
          <Icon name="link" size={18} />
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>

      {!store.verified && progress && (
        <section className={styles.verify}>
          <p className={styles.verifyTitle}>Get your Verified badge</p>
          <p className={styles.verifyText}>
            Buyers decide this, not us. The badge is yours automatically once
            all of these are true.
          </p>

          {[
            {
              label: "Confirmed deliveries",
              value: `${progress.confirmed} of ${progress.need_confirmed}`,
              done: progress.confirmed >= progress.need_confirmed,
            },
            {
              label: "Different buyers",
              value: `${progress.buyers} of ${progress.need_buyers}`,
              done: progress.buyers >= progress.need_buyers,
            },
            {
              label: "Reviews",
              value: `${progress.reviews} of ${progress.need_reviews}`,
              done: progress.reviews >= progress.need_reviews,
            },
            {
              label: "Rating",
              value: progress.rating
                ? `${Number(progress.rating).toFixed(1)} (need ${progress.need_rating.toFixed(1)})`
                : `none yet (need ${progress.need_rating.toFixed(1)})`,
              done: progress.rating >= progress.need_rating,
            },
            {
              label: "Delivered on time",
              value:
                progress.on_time === null
                  ? `none yet (need ${progress.need_on_time}%)`
                  : `${progress.on_time}% (need ${progress.need_on_time}%)`,
              done: progress.on_time >= progress.need_on_time,
            },
          ].map((item) => (
            <div key={item.label} className={styles.verifyRow}>
              <span
                className={`${styles.verifyDot} ${item.done ? styles.verifyDotOn : ""}`}
              />
              <span className={styles.verifyLabel}>{item.label}</span>
              <span className={styles.verifyValue}>{item.value}</span>
            </div>
          ))}
        </section>
      )}

      <section className={styles.details}>
        {ROWS.map(({ key, label }) => {
          const open = editing === key;
          return (
            <div key={key} className={styles.item}>
              <button
                type="button"
                className={styles.row}
                aria-expanded={open}
                onClick={() => (open ? setEditing(null) : openEditor(key))}
              >
                <span className={styles.rowLabel}>{label}</span>
                <span className={styles.rowValue}>{show(key, store)}</span>
                <span
                  className={`${styles.chev} ${open ? styles.chevOpen : ""}`}
                >
                  <Icon name="chev" size={18} />
                </span>
              </button>

              {open && (
                <form className={styles.editor} onSubmit={save} noValidate>
                  {editor(key)}
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                  <div className={styles.editorActions}>
                    <Button type="submit" size="compact" disabled={busy}>
                      {busy ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      size="compact"
                      variant="secondary"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </section>

      <section className={styles.danger}>
        <h2 className={styles.dangerTitle}>Delete store</h2>
        <p className={styles.dangerText}>
          This permanently removes the store, its products, its reviews, its
          orders and its verified badge. The store link will stop working. This
          can’t be undone.
        </p>
        <button
          type="button"
          className={styles.dangerButton}
          onClick={openSheet}
        >
          <Icon name="trash" size={18} />
          Delete this store
        </button>
      </section>

      {sheetOpen && (
        <div
          className={styles.overlay}
          onClick={() => !deleting && setSheetOpen(false)}
        >
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.warnIcon}>
              <Icon name="warn" size={24} />
            </div>
            <h2 id="delete-title" className={styles.sheetTitle}>
              Delete {store.name}?
            </h2>
            <p className={styles.sheetText}>
              This will permanently delete the store, its {productCount}{" "}
              {productCount === 1 ? "product" : "products"}, its reviews, its
              orders and its verified badge. {SITE}/store/{store.slug} will stop
              working. You can’t undo this.
            </p>

            <Input
              label="Type the store name to confirm"
              size="large"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={store.name}
              autoComplete="off"
              autoFocus
            />

            {sheetError && (
              <p className={styles.error} role="alert">
                {sheetError}
              </p>
            )}

            <button
              type="button"
              className={`${styles.deleteButton} ${matches ? styles.deleteReady : ""}`}
              disabled={!matches || deleting}
              onClick={deleteStore}
            >
              {deleting ? "Deleting..." : "Delete store"}
            </button>
            <p className={styles.sheetCaption}>
              The button turns red once the name matches.
            </p>
            <Button
              size="large"
              variant="secondary"
              full
              disabled={deleting}
              onClick={() => setSheetOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
