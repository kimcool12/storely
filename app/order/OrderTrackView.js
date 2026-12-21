"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import Icon from "@/components/ui/Icon/Icon";
import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import Stars from "@/components/buyer/Stars";
import { createClient } from "@/lib/supabase/client";
import { resizeImage } from "@/lib/productImage";
import { RATING_LABELS, formatDate } from "@/lib/reviews";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { isNetworkError, NETWORK_MESSAGE } from "@/lib/network";
import styles from "./OrderTrackView.module.scss";

const STEPS = [
  {
    title: "Order sent",
    done: "You sent the order on WhatsApp",
    todo: "",
  },
  {
    title: "Seller confirmed",
    done: "The seller accepted your order",
    todo: "Waiting for the seller to accept your order",
  },
  {
    title: "Delivered",
    done: "The seller marked this order as delivered",
    todo: "The seller will mark it delivered",
  },
];

export default function OrderTrackView({ refCode, initialOrder }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [order, setOrder] = useState(initialOrder);

  // when the server sends fresh data (after the seller updates), use it
  const [seenInitial, setSeenInitial] = useState(initialOrder);
  if (initialOrder !== seenInitial) {
    setSeenInitial(initialOrder);
    setOrder(initialOrder);
  }

  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const previewUrl = useMemo(
    () => (photo ? URL.createObjectURL(photo) : ""),
    [photo],
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const reached = [true, order.status !== "new", order.status === "delivered"];
  const confirmed = Boolean(order.buyer_confirmed_at);
  const reviewed = Boolean(order.review);
  const store = order.store;

  const reportLink = buildWhatsAppLink(
    store.whatsapp_number,
    `Hello ${store.name}, I have a problem with Order #${order.number}: `,
  );

  async function confirmDelivery() {
    if (busy) return;
    setBusy(true);
    setError("");

    const { error: confirmError } = await supabase.rpc("confirm_delivery", {
      p_ref: refCode,
    });

    setBusy(false);

    if (confirmError) {
      setError(
        isNetworkError(confirmError)
          ? NETWORK_MESSAGE
          : confirmError.message.includes("not_delivered")
            ? "The seller hasn’t marked this order as delivered yet."
            : "We couldn’t confirm delivery. Please try again.",
      );
      return;
    }

    setOrder({ ...order, buyer_confirmed_at: new Date().toISOString() });
    router.refresh();
  }

  async function onPickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose a photo.");
      return;
    }

    try {
      setPhoto(await resizeImage(file));
      setError("");
    } catch {
      setError("We couldn’t read that photo. Try another one.");
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!rating || busy) return;

    setBusy(true);
    setError("");

    let photoPath = null;
    if (photo) {
      const path = `${order.token}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("review-images")
        .upload(path, photo, { contentType: "image/jpeg" });

      if (uploadError) {
        setBusy(false);
        setError(
          isNetworkError(uploadError)
            ? NETWORK_MESSAGE
            : "We couldn’t upload the photo. Please try again.",
        );
        return;
      }
      photoPath = path;
    }

    const { error: reviewError } = await supabase.rpc("submit_review", {
      p_ref: refCode,
      p_rating: rating,
      p_text: text.trim(),
      p_photo_path: photoPath,
    });

    setBusy(false);

    if (reviewError) {
      setError(
        isNetworkError(reviewError)
          ? NETWORK_MESSAGE
          : reviewError.message.includes("already_reviewed")
            ? "You already reviewed this order."
            : reviewError.message.includes("not_confirmed")
              ? "Confirm delivery first, then leave your review."
              : "We couldn’t send your review. Please try again.",
      );
      return;
    }

    setOrder({ ...order, review: { rating, text: text.trim() } });
    router.refresh();
  }

  return (
    <BuyerPage>
      <BuyerTopBar storeSlug={store.slug} backHref={`/store/${store.slug}`} />

      <div className={styles.heading}>
        <h1 className={styles.title}>Order #{order.number}</h1>
        <p className={styles.meta}>
          {store.name} · {formatDate(order.created_at)}
        </p>
      </div>

      <section className={styles.timeline}>
        {STEPS.map((step, index) => (
          <div key={step.title} className={styles.step}>
            <div className={styles.marker}>
              <span
                className={`${styles.dot} ${reached[index] ? styles.dotOn : ""}`}
              >
                {reached[index] && <Icon name="check-white" size={13} />}
              </span>
              {index < STEPS.length - 1 && (
                <span
                  className={`${styles.line} ${reached[index + 1] ? styles.lineOn : ""}`}
                />
              )}
            </div>
            <div className={styles.stepText}>
              <p
                className={`${styles.stepTitle} ${reached[index] ? "" : styles.muted}`}
              >
                {step.title}
              </p>
              <p className={styles.stepSub}>
                {reached[index] ? step.done : step.todo}
              </p>
            </div>
          </div>
        ))}
      </section>

      {order.status === "delivered" && !confirmed && (
        <section className={styles.askCard}>
          <p className={styles.askTitle}>Did your order arrive?</p>
          <p className={styles.askText}>
            Confirm delivery to leave a verified review.
          </p>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button size="large" full onClick={confirmDelivery} disabled={busy}>
            {busy ? "Confirming..." : "Yes, I received my order"}
          </Button>
        </section>
      )}

      {confirmed && (
        <section className={styles.confirmed}>
          <Icon name="shield-green" size={22} />
          <div className={styles.confirmedText}>
            <p className={styles.confirmedTitle}>You confirmed delivery</p>
            <p className={styles.confirmedSub}>
              {reviewed
                ? "Thank you for your review."
                : "Thank you. You can now leave a review."}
            </p>
          </div>
        </section>
      )}

      {confirmed && reviewed && (
        <section className={styles.form}>
          <p className={styles.formTitle}>Your review</p>
          <Stars value={order.review.rating} size={20} />
          {order.review.text && (
            <p className={styles.reviewText}>{order.review.text}</p>
          )}
        </section>
      )}

      {confirmed && !reviewed && (
        <form className={styles.form} onSubmit={submitReview} noValidate>
          <p className={styles.formTitle}>Rate your order</p>

          <div className={styles.stars} role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                className={styles.starButton}
                onClick={() => setRating(n)}
              >
                <Icon name={n <= rating ? "star" : "star-empty"} size={34} />
              </button>
            ))}
          </div>
          <p className={styles.ratingLabel}>
            {rating ? RATING_LABELS[rating] : "Tap a star to rate"}
          </p>

          <textarea
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tell others how it went. Was it as described? Was delivery on time?"
            maxLength={600}
            aria-label="Your review"
          />

          <label className={styles.addPhoto}>
            <input
              type="file"
              accept="image/*"
              className={styles.fileInput}
              onChange={onPickPhoto}
            />
            <Icon name="camera-teal" size={18} />
            {photo ? "Change photo" : "Add a photo (optional)"}
          </label>

          {previewUrl && (
            <div className={styles.preview}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Your photo"
                className={styles.previewImg}
              />
              <button
                type="button"
                className={styles.removePhoto}
                onClick={() => setPhoto(null)}
              >
                Remove photo
              </button>
            </div>
          )}

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <Button type="submit" size="large" full disabled={!rating || busy}>
            {busy ? "Sending..." : "Submit review"}
          </Button>

          <div className={styles.trust}>
            <Icon name="shield" size={16} />
            <p>
              Your review will show a Verified purchase tag, because the seller
              delivered this order.
            </p>
          </div>
        </form>
      )}

      <a
        href={reportLink}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.report}
      >
        Something went wrong with this order? Report a problem
      </a>
    </BuyerPage>
  );
}
