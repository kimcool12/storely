package shop

import (
	"context"
	"fmt"
	"log/slog"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"

	"storely/internal/bachs"
)

// StartPayment records a pending payment and returns where the seller pays.
func (s *Shop) StartPayment(ctx context.Context, b *bachs.Client, u *User, planName string, months int) (string, error) {
	p, ok := Plans[planName]
	if !ok || p.Price == 0 || months < 1 || months > 12 {
		return "", Bad("Choose a paid plan.")
	}
	amount := p.Price * int64(months)
	var id string
	err := s.DB.QueryRow(ctx, `insert into payments (user_id, plan, months, amount) values ($1,$2,$3,$4)
		returning id::text`, u.ID, planName, months, amount).Scan(&id)
	if err != nil {
		return "", err
	}
	req := bachs.Request{PaymentID: id, Email: u.Email, Name: u.FullName, Naira: amount}
	if len(s.WebURL) > 8 && s.WebURL[:8] == "https://" {
		req.ReturnURL = s.WebURL + "/dashboard/billing"
	}
	checkout, err := b.Checkout(ctx, req)
	if err != nil {
		return "", err
	}
	_, err = s.DB.Exec(ctx, `update payments set checkout_id = $2 where id = $1`, id, checkout.ID)
	return checkout.URL, err
}

type Payment struct {
	Plan      string    `json:"plan"`
	Months    int       `json:"months"`
	Amount    int64     `json:"amount"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

func (s *Shop) Payments(ctx context.Context, userID string) ([]Payment, error) {
	rows, err := s.DB.Query(ctx, `select plan, months, amount, status, created_at from payments
		where user_id = $1 order by created_at desc limit 24`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Payment])
}

// PaymentEvent applies a verified Bachs webhook. Running it twice is harmless.
func (s *Shop) PaymentEvent(ctx context.Context, e bachs.Event) error {
	paid := e.Type == "collection.succeeded" ||
		(e.Type == "checkout.completed" && e.Data.PaymentStatus == "paid")
	failed := e.Type == "collection.failed" || e.Type == "checkout.expired"
	if !paid && !failed {
		return nil
	}
	if failed {
		_, err := s.DB.Exec(ctx, `update payments set status = 'failed'
			where checkout_id = $1 and status = 'pending'`, e.Data.CheckoutID)
		return err
	}

	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id, userID, planName string
	var months int
	var amount int64
	// a late success may follow a failed attempt, so only 'paid' is final
	err = tx.QueryRow(ctx, `select id::text, user_id::text, plan, months, amount from payments
		where checkout_id = $1 and status <> 'paid' for update`, e.Data.CheckoutID).
		Scan(&id, &userID, &planName, &months, &amount)
	if notFound(err) == ErrNotFound {
		return nil // already applied, or not ours
	}
	if err != nil {
		return err
	}
	got, err := strconv.ParseFloat(e.Data.Amount, 64)
	if err != nil || got < float64(amount) || (e.Data.Currency != "" && e.Data.Currency != "NGN") {
		slog.Error("payment does not match what was asked", "payment", id, "amount", e.Data.Amount, "currency", e.Data.Currency)
		return nil
	}
	if _, err := tx.Exec(ctx, `update payments set status = 'paid', paid_at = now() where id = $1`, id); err != nil {
		return err
	}
	// renewing the same plan adds time; changing plan starts today
	var until time.Time
	err = tx.QueryRow(ctx, `update users set
		plan_expires_at = case when plan = $2 and plan_expires_at > now() then plan_expires_at else now() end
			+ make_interval(days => 30 * $3),
		plan = $2, expiry_reminded_at = null where id = $1 returning plan_expires_at`,
		userID, planName, months).Scan(&until)
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	s.Alert(ctx, userID, "Payment received",
		fmt.Sprintf("Your %s plan is active until %s.", planName, until.Format("2 Jan 2006")), "/dashboard/billing")
	return nil
}

// Housekeeping reminds sellers before a plan ends and drops stale rows.
func (s *Shop) Housekeeping(ctx context.Context) error {
	rows, err := s.DB.Query(ctx, `update users set expiry_reminded_at = now()
		where plan <> 'free' and expiry_reminded_at is null
		and plan_expires_at between now() and now() + interval '3 days'
		returning id::text, plan, plan_expires_at`)
	if err != nil {
		return err
	}
	type due struct {
		ID, Plan string
		Ends     time.Time
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[due])
	if err != nil {
		return err
	}
	for _, d := range list {
		s.Alert(ctx, d.ID, "Your plan ends soon",
			fmt.Sprintf("Your %s plan ends on %s. Renew to keep your stores live.", d.Plan, d.Ends.Format("2 Jan 2006")),
			"/dashboard/billing")
	}
	for _, q := range []string{
		`delete from sessions where expires_at < now()`,
		`delete from password_resets where expires_at < now()`,
		`delete from bot_messages where received_at < now() - interval '7 days'`,
	} {
		if _, err := s.DB.Exec(ctx, q); err != nil {
			return err
		}
	}
	return nil
}
