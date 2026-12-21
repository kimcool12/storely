"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import styles from "./ShareView.module.scss";

const SITE = "storely.com";

export default function ShareView({ stores }) {
  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [qr, setQr] = useState("");
  const [toast, setToast] = useState("");
  const [soon, setSoon] = useState(false);

  const store = stores.find((s) => s.id === storeId) ?? stores[0];
  const slug = store?.slug;

  // a real QR code that opens the store page
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    QRCode.toDataURL(`${window.location.origin}/store/${slug}`, {
      width: 512,
      margin: 1,
      color: { dark: "#1a2330", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!store) {
    return (
      <>
        <header className={styles.heading}>
          <h1 className={styles.title}>Share</h1>
          <p className={styles.sub}>Get more buyers with your store link</p>
        </header>
        <section className={styles.emptyCard}>
          <p className={styles.emptyTitle}>Create a store first</p>
          <p className={styles.emptyText}>
            Your store link and QR code appear here once you have a store.
          </p>
          <Button href="/signup" size="compact">
            Create my store
          </Button>
        </section>
      </>
    );
  }

  const path = `/store/${slug}`;
  const displayLink = `${SITE}${path}`;
  const captionBase = `Shop ${store.name} on Storely. ${
    store.verified
      ? "Verified seller, pay on delivery."
      : "Pay on delivery available."
  }`;

  function fullLink() {
    return `${window.location.origin}${path}`;
  }

  function showToast(message) {
    setToast(message);
    setTimeout(() => setToast(""), 2800);
  }

  async function copyText(text, message) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(message);
    } catch {
      showToast("Couldn’t copy. Please copy it by hand.");
    }
  }

  function openNew(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function downloadQr() {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `${slug}-qr.png`;
    a.click();
  }

  const caption = () => `${captionBase} Order here: ${fullLink()}`;

  const rows = [
    {
      id: "status",
      icon: "chat-teal",
      label: "WhatsApp Status",
      run: () =>
        copyText(
          caption(),
          "Caption copied. Open WhatsApp, tap Status and paste it.",
        ),
    },
    {
      id: "chat",
      icon: "chat-teal",
      label: "WhatsApp chat or group",
      run: () =>
        openNew(`https://wa.me/?text=${encodeURIComponent(caption())}`),
    },
    {
      id: "instagram",
      icon: "link-teal",
      label: "Instagram bio",
      run: () =>
        copyText(fullLink(), "Link copied. Paste it in your Instagram bio."),
    },
    {
      id: "x",
      icon: "share-teal",
      label: "X",
      run: () =>
        openNew(
          `https://x.com/intent/post?text=${encodeURIComponent(caption())}`,
        ),
    },
    {
      id: "telegram",
      icon: "share-teal",
      label: "Telegram",
      run: () =>
        openNew(
          `https://t.me/share/url?url=${encodeURIComponent(fullLink())}&text=${encodeURIComponent(captionBase)}`,
        ),
    },
  ];

  return (
    <>
      <header className={styles.heading}>
        <h1 className={styles.title}>Share</h1>
        <p className={styles.sub}>Get more buyers with your store link</p>
      </header>

      {stores.length > 1 && (
        <div className={styles.chips} role="radiogroup" aria-label="Store">
          {stores.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={s.id === store.id}
              onClick={() => {
                setStoreId(s.id);
                setQr("");
              }}
              className={`${styles.chip} ${s.id === store.id ? styles.chipActive : ""}`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {!store.active && (
        <p className={styles.notice}>
          This store is paused, so buyers can’t order yet. Upgrade your plan to
          bring it back.
        </p>
      )}

      <section className={styles.linkCard}>
        <p className={styles.linkLabel}>Your store link</p>
        <p className={styles.link}>{displayLink}</p>
        <div className={styles.linkActions}>
          <button
            type="button"
            className={styles.copyButton}
            onClick={() => copyText(fullLink(), "Link copied")}
          >
            <Icon name="link-white" size={16} />
            Copy link
          </button>
          <a href={path} className={styles.openButton}>
            Open store
          </a>
        </div>
      </section>

      <section className={styles.qrCard}>
        <div className={styles.qrTile}>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr}
              alt={`QR code for ${store.name}`}
              className={styles.qr}
            />
          ) : (
            <span className={styles.qrEmpty} />
          )}
        </div>
        <div className={styles.qrText}>
          <p className={styles.qrTitle}>QR code</p>
          <p className={styles.qrDesc}>
            Print it for your shop or add it to flyers and packages.
          </p>
          <button
            type="button"
            className={styles.downloadButton}
            onClick={downloadQr}
            disabled={!qr}
          >
            <Icon name="download" size={16} />
            Download
          </button>
        </div>
      </section>

      <section className={styles.catalog}>
        <div className={styles.catalogTop}>
          <div className={styles.catalogIcon}>
            <Icon name="sparkle" size={22} />
          </div>
          <div className={styles.catalogText}>
            <div className={styles.catalogTitleRow}>
              <p className={styles.catalogTitle}>Bring your WhatsApp catalog</p>
              <span className={styles.newPill}>New</span>
            </div>
            <p className={styles.catalogDesc}>
              Connect WhatsApp and let our AI add your products for you.
            </p>
          </div>
        </div>
        <button
          type="button"
          className={styles.connectButton}
          onClick={() => setSoon(true)}
        >
          <Icon name="chat-white" size={18} />
          Connect WhatsApp
        </button>
        {soon && (
          <p className={styles.soon} role="status">
            Coming soon. For now, add products from the Products tab.
          </p>
        )}
      </section>

      <section className={styles.shareTo}>
        <p className={styles.shareTitle}>Share to</p>
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            className={styles.shareRow}
            onClick={row.run}
          >
            <span className={styles.shareIcon}>
              <Icon name={row.icon} size={17} />
            </span>
            <span className={styles.shareLabel}>{row.label}</span>
            <Icon name="chev" size={18} />
          </button>
        ))}
      </section>

      <section className={styles.captionCard}>
        <div className={styles.captionTop}>
          <p className={styles.captionTitle}>Ready-to-post caption</p>
          <button
            type="button"
            className={styles.captionCopy}
            onClick={() => copyText(caption(), "Caption copied")}
          >
            Copy
          </button>
        </div>
        <div className={styles.caption}>
          <p className={styles.captionText}>
            {captionBase} Order here: {displayLink}
          </p>
        </div>
      </section>

      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
    </>
  );
}
