"use client";
import { useState } from "react";
import Icon from "@/components/ui/Icon/Icon";
import Button from "@/components/ui/Button/Button";
import BuyerPage from "@/components/buyer/BuyerPage";
import BuyerTopBar from "@/components/buyer/BuyerTopBar";
import Stars from "@/components/buyer/Stars";
import ReviewItem from "@/components/store/ReviewItem";
import styles from "./ReviewsView.module.scss";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "5", label: "5 stars" },
  { id: "4", label: "4 stars" },
  { id: "photos", label: "With photos" },
];

export default function ReviewsView({
  store,
  reviews,
  average,
  deliveredOrders,
}) {
  const [filter, setFilter] = useState("all");

  const total = reviews.length;
  const counts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
  }));

  const visible = reviews.filter(
    (r) =>
      filter === "all" ||
      (filter === "5" && r.rating === 5) ||
      (filter === "4" && r.rating === 4) ||
      (filter === "photos" && r.photoUrl),
  );

  return (
    <BuyerPage>
      <BuyerTopBar storeSlug={store.slug} backHref={`/store/${store.slug}`} />

      <div className={styles.heading}>
        <h1 className={styles.title}>Reviews</h1>
        <p className={styles.sub}>{store.name}</p>
      </div>

      <section className={styles.summary}>
        <div className={styles.average}>
          <p className={styles.averageValue}>{average ?? "New"}</p>
          {average && <Stars value={average} size={14} />}
          <p className={styles.averageCount}>
            {deliveredOrders} delivered orders
          </p>
        </div>

        <div className={styles.distribution}>
          {counts.map(({ star, count }) => {
            const percent = total ? Math.round((count / total) * 100) : 0;
            return (
              <div key={star} className={styles.barRow}>
                <span className={styles.barLabel}>{star}</span>
                <span className={styles.track}>
                  <span
                    className={styles.fill}
                    style={{ width: `${percent}%` }}
                  />
                </span>
                <span className={styles.percent}>{percent}%</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className={styles.banner}>
        <Icon name="shield" size={20} />
        <p>
          Every review here comes from a delivered order that the buyer
          confirmed.
        </p>
      </div>

      <div
        className={styles.chips}
        role="radiogroup"
        aria-label="Filter reviews"
      >
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`${styles.chip} ${filter === f.id ? styles.chipActive : ""}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className={styles.list}>
        {visible.length === 0 ? (
          <p className={styles.empty}>
            {total === 0
              ? "No reviews yet. Reviews appear after a buyer confirms delivery."
              : "No reviews match this filter."}
          </p>
        ) : (
          visible.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              storeName={store.name}
              reportable
            />
          ))
        )}
      </div>

      <Button
        href={`/store/${store.slug}`}
        size="large"
        variant="secondary"
        full
      >
        Back to store
      </Button>
    </BuyerPage>
  );
}
