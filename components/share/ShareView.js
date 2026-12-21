"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import styles from "./ShareView.module.scss";

const subscribe = () => () => {};
const enc = encodeURIComponent;

const TARGETS = [
  {
    label: "WhatsApp Status",
    icon: "chat",
    url: (t) => `https://wa.me/?text=${enc(t)}`,
  },
  {
    label: "WhatsApp chat or group",
    icon: "chat",
    url: (t) => `https://wa.me/?text=${enc(t)}`,
  },
  { label: "Instagram bio", icon: "link", url: null },
  {
    label: "X",
    icon: "share",
    url: (t) => `https://twitter.com/intent/tweet?text=${enc(t)}`,
  },
  {
    label: "Telegram",
    icon: "share",
    url: (t, link) => `https://t.me/share/url?url=${enc(link)}&text=${enc(t)}`,
  },
];

function Img({ name, size }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img src={`/icons/share-${name}.svg`} alt="" width={size} height={size} />
  );
}

export default function ShareView({ stores }) {
  const [selected, setSelected] = useState(0);
  const [qr, setQr] = useState("");
  const [notice, setNotice] = useState("");
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );

  const store = stores[selected];
  const link = store ? `${origin}/store/${store.slug}` : "";
  const shortLink = link.replace(/^https?:\/\//, "");
  const intro = store
    ? `Shop ${store.name} on Storely. ${store.verified ? "Verified seller, pay" : "Pay"} on delivery.`
    : "";
  const caption = `${intro} Order here: ${link}`;

  useEffect(() => {
    if (!origin || !link) return;
    let current = true;
    QRCode.toDataURL(link, {
      width: 600,
      margin: 1,
      color: { dark: "#1a2330" },
    })
      .then((data) => current && setQr(data))
      .catch(() => current && setQr(""));
    return () => {
      current = false;
    };
  }, [origin, link]);

  if (!store)
    return <p className={styles.sub}>Create a store to get a link to share.</p>;

  async function copy(text, message) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setNotice("Couldn’t copy. Press and hold the text to copy it.");
    }
  }

  function share(target) {
    if (!target.url) {
      copy(link, "Link copied. Paste it into your Instagram bio.");
      return;
    }
    // X and WhatsApp get the link inside the caption; Telegram takes it separately
    const text = target.label === "Telegram" ? intro : caption;
    window.open(target.url(text, link), "_blank", "noopener,noreferrer");
  }

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Share</h1>
        <p className={styles.sub}>Get more buyers with your store link</p>
      </header>

      {stores.length > 1 && (
        <div className={styles.chips}>
          {stores.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              aria-pressed={i === selected}
              className={styles.chip}
              onClick={() => {
                setSelected(i);
                setNotice("");
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <section className={styles.linkCard}>
        <p className={styles.linkLabel}>Your store link</p>
        <p className={styles.link}>{shortLink}</p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            onClick={() => copy(link, "Link copied")}
          >
            <Img name="link-white" size={16} />
            Copy link
          </button>
          <a
            className={styles.secondary}
            href={`/store/${store.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open store
          </a>
        </div>
      </section>

      <p className={styles.notice} role="status">
        {notice}
      </p>

      <section className={`${styles.card} ${styles.qrCard}`}>
        <div className={styles.qrBox}>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr}
              alt={`QR code for ${store.name}`}
              width={70}
              height={70}
            />
          )}
        </div>
        <div className={styles.qrText}>
          <p className={styles.heading}>QR code</p>
          <p className={styles.small}>
            Print it for your shop or add it to flyers and packages.
          </p>
          {qr && (
            <a
              className={styles.secondary}
              href={qr}
              download={`${store.slug}-qr.png`}
            >
              <Img name="download" size={16} />
              Download
            </a>
          )}
        </div>
      </section>

      <section className={styles.catalog}>
        <div className={styles.catalogTop}>
          <span className={styles.sparkle}>
            <Img name="sparkle" size={22} />
          </span>
          <div>
            <p className={styles.heading}>
              Bring your WhatsApp catalog{" "}
              <span className={styles.pill}>New</span>
            </p>
            <p className={styles.catalogText}>
              Connect WhatsApp and let our AI add your products for you.
            </p>
          </div>
        </div>
        <button
          type="button"
          className={styles.connect}
          onClick={() => setNotice("WhatsApp catalog import is coming soon.")}
        >
          <Img name="chat-white" size={18} />
          Connect WhatsApp
        </button>
      </section>

      <section className={`${styles.card} ${styles.shareCard}`}>
        <h2 className={styles.cardTitle}>Share to</h2>
        {TARGETS.map((target) => (
          <button
            key={target.label}
            type="button"
            className={styles.row}
            onClick={() => share(target)}
          >
            <span className={styles.tile}>
              <Img name={target.icon} size={17} />
            </span>
            <span className={styles.rowLabel}>{target.label}</span>
            <Img name="chevron" size={18} />
          </button>
        ))}
      </section>

      <section className={`${styles.card} ${styles.captionCard}`}>
        <div className={styles.captionTop}>
          <h2 className={styles.cardTitle}>Ready-to-post caption</h2>
          <button
            type="button"
            className={styles.copy}
            onClick={() => copy(caption, "Caption copied")}
          >
            Copy
          </button>
        </div>
        <p className={styles.caption}>{caption}</p>
      </section>
    </div>
  );
}
