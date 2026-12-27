package shop

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
)

// What a store needs for the Verified badge.
const (
	needConfirmed = 10
	needBuyers    = 5
	needReviews   = 5
	needRating    = 4.0
	needOnTime    = 80
	onTimeDays    = 3 // delivered within this many days of ordering
)

// SubmitReview needs a confirmed delivery and allows one review per order.
func (s *Shop) SubmitReview(ctx context.Context, ref string, rating int, text, photoURL string) error {
	o, err := s.Order(ctx, ref)
	if err != nil {
		return err
	}
	if rating < 1 || rating > 5 {
		return Bad("Choose 1 to 5 stars.")
	}
	if o.ConfirmedAt == nil {
		return fail(http.StatusConflict, "not_confirmed", "Confirm delivery first, then leave your review.")
	}
	_, err = s.DB.Exec(ctx, `insert into reviews (store_id, order_id, reviewer_name, rating, text, photo_url)
		values ($1,$2,$3,$4,$5,$6)`, o.Store.ID, o.Number, o.buyerName, rating, clip(text, 600), photoURL)
	if isUnique(err) {
		return fail(http.StatusConflict, "already_reviewed", "You already reviewed this order.")
	}
	if err != nil {
		return err
	}
	s.Alert(ctx, o.Store.OwnerID, fmt.Sprintf("New %d-star review", rating),
		fmt.Sprintf("Order #%d at %s was reviewed.", o.Number, o.Store.Name), "/dashboard/reviews")
	return s.refreshBadge(ctx, o.Store.ID)
}

type Review struct {
	ID        int64     `json:"id"`
	StoreName string    `json:"store_name"`
	Name      string    `json:"name"`
	Rating    int       `json:"rating"`
	Text      string    `json:"text"`
	PhotoURL  string    `json:"photo_url"`
	Reply     string    `json:"reply"`
	Bought    string    `json:"bought"`
	BoughtAt  time.Time `json:"bought_at"`
	Hidden    bool      `json:"hidden"`
}

const reviewSelect = `select r.id, s.name, r.reviewer_name, r.rating, r.text, r.photo_url, r.reply,
	coalesce((select string_agg(i.name, ', ') from order_items i where i.order_id = o.id), ''), o.created_at, r.hidden
	from reviews r join stores s on s.id = r.store_id join orders o on o.id = r.order_id `

func (s *Shop) reviews(ctx context.Context, where, arg string) ([]Review, error) {
	rows, err := s.DB.Query(ctx, reviewSelect+where+` order by r.created_at desc limit 500`, arg)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Review])
}

func (s *Shop) StoreReviews(ctx context.Context, storeID string) ([]Review, error) {
	return s.reviews(ctx, `where r.store_id = $1 and not r.hidden`, storeID)
}

func (s *Shop) MyReviews(ctx context.Context, userID string) ([]Review, error) {
	return s.reviews(ctx, `where s.owner_id = $1`, userID)
}

func (s *Shop) Reply(ctx context.Context, userID string, reviewID int64, reply string) error {
	tag, err := s.DB.Exec(ctx, `update reviews r set reply = $3 from stores s
		where s.id = r.store_id and r.id = $1 and s.owner_id = $2`, reviewID, userID, clip(reply, 600))
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

type Stats struct {
	Orders int      `json:"orders"`
	Rating *float64 `json:"rating"`
	OnTime *int     `json:"onTime"`
}

func (s *Shop) Stats(ctx context.Context, storeID string) (st Stats, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select count(*) from orders where store_id = $1 and status = 'delivered'),
		(select round(avg(rating), 1)::float8 from reviews where store_id = $1 and not hidden),
		(select round(100.0 * count(*) filter (where delivered_at <= created_at + make_interval(days => $2))
			/ nullif(count(*), 0))::int from orders where store_id = $1 and status = 'delivered')`,
		storeID, onTimeDays).Scan(&st.Orders, &st.Rating, &st.OnTime)
	return
}

type Progress struct {
	Confirmed     int      `json:"confirmed"`
	NeedConfirmed int      `json:"need_confirmed"`
	Buyers        int      `json:"buyers"`
	NeedBuyers    int      `json:"need_buyers"`
	Reviews       int      `json:"reviews"`
	NeedReviews   int      `json:"need_reviews"`
	Rating        *float64 `json:"rating"`
	NeedRating    float64  `json:"need_rating"`
	OnTime        *int     `json:"on_time"`
	NeedOnTime    int      `json:"need_on_time"`
}

func (p Progress) Met() bool {
	return p.Confirmed >= needConfirmed && p.Buyers >= needBuyers && p.Reviews >= needReviews &&
		p.Rating != nil && *p.Rating >= needRating && p.OnTime != nil && *p.OnTime >= needOnTime
}

func (s *Shop) Progress(ctx context.Context, storeID string) (Progress, error) {
	p := Progress{NeedConfirmed: needConfirmed, NeedBuyers: needBuyers, NeedReviews: needReviews,
		NeedRating: needRating, NeedOnTime: needOnTime}
	stats, err := s.Stats(ctx, storeID)
	if err != nil {
		return p, err
	}
	p.Rating, p.OnTime = stats.Rating, stats.OnTime
	err = s.DB.QueryRow(ctx, `select count(*), count(distinct buyer_phone),
		(select count(*) from reviews where store_id = $1 and not hidden)
		from orders where store_id = $1 and buyer_confirmed_at is not null`, storeID).
		Scan(&p.Confirmed, &p.Buyers, &p.Reviews)
	return p, err
}

func (s *Shop) refreshBadge(ctx context.Context, storeID string) error {
	p, err := s.Progress(ctx, storeID)
	if err != nil {
		return err
	}
	_, err = s.DB.Exec(ctx, `update stores set verified = $2 where id = $1`, storeID, p.Met())
	return err
}
