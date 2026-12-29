import Icon from "@/components/ui/Icon/Icon";
import Stars from "@/components/buyer/Stars";
import ReportButton from "@/components/store/ReportButton";
import { formatDate } from "@/lib/reviews";
import styles from "./ReviewItem.module.scss";

export default function ReviewItem({
  review,
  storeName,
  compact = false,
  reportable = false,
}) {
  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <div className={styles.who}>
          <p className={`${styles.name} ${compact ? styles.nameSmall : ""}`}>
            {review.name}
          </p>
          <Stars value={review.rating} size={compact ? 14 : 13} />
        </div>
        <span className={styles.verified}>
          <Icon name="check-small" size={12} />
          Verified purchase
        </span>
      </div>

      {!compact && review.bought && (
        <p className={styles.bought}>
          Bought: {review.bought}
          {review.boughtAt && ` · ${formatDate(review.boughtAt)}`}
        </p>
      )}

      {review.text && (
        <p className={`${styles.text} ${compact ? styles.textSmall : ""}`}>
          {review.text}
        </p>
      )}

      {!compact && review.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={review.photoUrl}
          alt="Photo from the buyer"
          className={styles.photo}
        />
      )}

      {!compact && review.reply && (
        <div className={styles.reply}>
          <p className={styles.replyTitle}>Reply from {storeName}</p>
          <p className={styles.replyText}>{review.reply}</p>
        </div>
      )}
      {reportable && <ReportButton kind="review" id={review.id} />}
    </article>
  );
}
