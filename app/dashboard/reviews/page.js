"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button/Button";
import Stars from "@/components/buyer/Stars";
import { api } from "@/lib/api";
import styles from "./page.module.scss";

export default function SellerReviewsPage() {
  const [reviews, setReviews] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api("/reviews")
      .then((list) => setReviews(list ?? []))
      .catch((error) => setMessage(error.message));
  }, []);

  async function save(review) {
    setBusyId(review.id);
    setMessage("");
    const reply = (drafts[review.id] ?? review.reply).trim();

    try {
      await api(`/reviews/${review.id}/reply`, {
        method: "PUT",
        body: { reply },
      });
      setReviews((list) =>
        list.map((r) => (r.id === review.id ? { ...r, reply } : r)),
      );
      setMessage("Reply saved.");
    } catch (error) {
      setMessage(error.message);
    }
    setBusyId(null);
  }

  return (
    <main className={styles.page}>
      <Button href="/dashboard" variant="secondary" size="compact">
        Back to dashboard
      </Button>
      <h1 className={styles.title}>Reviews</h1>
      {message && <p role="status">{message}</p>}
      {reviews?.length === 0 && <p>No reviews yet.</p>}

      {reviews?.map((review) => (
        <section key={review.id} className={styles.card}>
          <p>
            <strong>{review.name}</strong> · {review.store_name}
          </p>
          <Stars value={review.rating} />
          {review.text && <p>{review.text}</p>}
          <textarea
            className={styles.textarea}
            aria-label={`Reply to ${review.name}`}
            placeholder="Write your reply"
            maxLength={600}
            value={drafts[review.id] ?? review.reply}
            onChange={(e) =>
              setDrafts({ ...drafts, [review.id]: e.target.value })
            }
          />
          <Button onClick={() => save(review)} disabled={busyId === review.id}>
            {busyId === review.id ? "Saving..." : "Save reply"}
          </Button>
        </section>
      ))}
    </main>
  );
}
