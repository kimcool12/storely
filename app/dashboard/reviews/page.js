"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button/Button";
import Stars from "@/components/buyer/Stars";
import { createClient } from "@/lib/supabase/client";
import styles from "./page.module.scss";

export default function SellerReviewsPage() {
  const [supabase] = useState(() => createClient());
  const [reviews, setReviews] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setMessage("Log in to see your reviews.");
        return;
      }

      const { data: stores, error: storeError } = await supabase
        .from("stores")
        .select("id, name")
        .eq("owner_id", auth.user.id);

      const { data, error } = await supabase
        .from("reviews")
        .select("id, store_id, reviewer_name, rating, text, reply")
        .in(
          "store_id",
          (stores ?? []).map((s) => s.id),
        )
        .order("created_at", { ascending: false });

      if (storeError || error) {
        setMessage("We couldn’t load your reviews. Refresh to try again.");
        return;
      }

      setReviews(
        data.map((r) => ({
          ...r,
          storeName: stores.find((s) => s.id === r.store_id)?.name,
        })),
      );
    }
    load();
  }, [supabase]);

  async function save(review) {
    setBusyId(review.id);
    setMessage("");
    const reply = (drafts[review.id] ?? review.reply ?? "").trim();

    const { error } = await supabase.rpc("reply_to_review", {
      p_review_id: String(review.id),
      p_reply: reply,
    });

    setBusyId(null);
    setMessage(error ? "Reply not saved. Please try again." : "Reply saved.");
    if (!error) {
      setReviews((list) =>
        list.map((r) => (r.id === review.id ? { ...r, reply } : r)),
      );
    }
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
            <strong>{review.reviewer_name}</strong> · {review.storeName}
          </p>
          <Stars value={review.rating} />
          {review.text && <p>{review.text}</p>}
          <textarea
            className={styles.textarea}
            aria-label={`Reply to ${review.reviewer_name}`}
            placeholder="Write your reply"
            maxLength={600}
            value={drafts[review.id] ?? review.reply ?? ""}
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
