// Package shop holds the business rules. The web API and the WhatsApp bot both
// go through it, so they cannot behave differently.
package shop

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"storely/internal/mail"
)

// Error is a problem the caller can show to the person.
type Error struct {
	Status        int
	Code, Message string
}

func (e *Error) Error() string { return e.Code }

func fail(status int, code, message string) error { return &Error{status, code, message} }

// Bad is an invalid request.
func Bad(message string) error { return fail(http.StatusBadRequest, "invalid", message) }

var (
	ErrNotFound = &Error{http.StatusNotFound, "not_found", "Not found."}
	ErrInactive = &Error{http.StatusConflict, "store_inactive", "This store isn’t taking orders right now."}
)

type plan struct {
	Price            int64
	Stores, Products int // 0 means unlimited
}

var Plans = map[string]plan{
	"free":     {0, 1, 10},
	"pro":      {10000, 3, 0},
	"business": {15000, 0, 0},
}

type Shop struct {
	DB     *pgxpool.Pool
	WebURL string
	// Optional ways of reaching people; nil switches that channel off.
	Mail func(mail.Message) error
	// Owns says whether a picture URL was saved here for that store.
	Owns       func(storeID, url string) bool
	SellerText func(ctx context.Context, number, store, order, total string) error
	BuyerText  func(ctx context.Context, waID, text string) error
	// Notify messages a linked seller; order is non-zero for a new order.
	Notify func(ctx context.Context, waID, text string, order int64) error

	bg sync.WaitGroup
}

// later runs slow work (email, WhatsApp) after the request has been answered.
func (s *Shop) later(what string, f func(ctx context.Context) error) {
	s.bg.Add(1)
	go func() {
		defer s.bg.Done()
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		if err := f(ctx); err != nil {
			slog.Warn(what+" failed", "err", err)
		}
	}()
}

// Wait finishes pending alerts before shutdown.
func (s *Shop) Wait() { s.bg.Wait() }

func token(bytes int) string {
	b := make([]byte, bytes)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func isUnique(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == "23505"
}

func notFound(err error) error {
	var pg *pgconn.PgError
	// 22P02: the id in the URL is not even the right shape
	if errors.Is(err, pgx.ErrNoRows) || (errors.As(err, &pg) && pg.Code == "22P02") {
		return ErrNotFound
	}
	return err
}

func clip(s string, n int) string {
	r := []rune(strings.TrimSpace(s))
	return string(r[:min(len(r), n)])
}

// Phone turns what people type into the international form WhatsApp uses.
func Phone(input string) string {
	digits := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, input)
	switch {
	case strings.HasPrefix(digits, "234"):
		return "234" + strings.TrimLeft(digits[3:], "0")
	case strings.HasPrefix(digits, "0"):
		return "234" + digits[1:]
	}
	return digits
}

func validPhone(p string) bool { return len(p) >= 12 && len(p) <= 15 }

// Alert records something a seller should know, emails it, and messages their
// linked WhatsApp.
func (s *Shop) Alert(ctx context.Context, userID, title, body, link string) {
	s.alert(ctx, userID, title, body, link)
	s.ping(userID, title+"\n"+body, 0, nil)
}

// ping messages the seller's linked number if WhatsApp still allows a free-form
// message (24 hours from their last one); otherwise it runs fallback.
func (s *Shop) ping(userID, text string, order int64, fallback func(context.Context) error) {
	if s.Notify == nil && fallback == nil {
		return
	}
	s.later("seller WhatsApp alert", func(ctx context.Context) error {
		if s.Notify != nil {
			var waID string
			err := s.DB.QueryRow(ctx, `select u.wa_id from users u join bot_sessions b on b.wa_id = u.wa_id
				where u.id = $1 and b.last_inbound > now() - interval '23 hours'`, userID).Scan(&waID)
			if err == nil {
				return s.Notify(ctx, waID, text, order)
			}
			if notFound(err) != ErrNotFound {
				return err
			}
		}
		if fallback != nil {
			return fallback(ctx)
		}
		return nil
	})
}

// alert saves the notification and emails it.
func (s *Shop) alert(ctx context.Context, userID, title, body, link string) {
	if _, err := s.DB.Exec(ctx, `insert into notifications (user_id, title, body, link) values ($1,$2,$3,$4)`,
		userID, title, body, link); err != nil {
		slog.Error("alert not saved", "err", err)
		return
	}
	if s.Mail == nil {
		return
	}
	s.later("alert email", func(ctx context.Context) error {
		var email string
		if err := s.DB.QueryRow(ctx, `select email from users where id = $1`, userID).Scan(&email); err != nil {
			return err
		}
		return s.Mail(mail.Message{To: email, Subject: title, Heading: title, Text: body,
			ButtonText: "Open Storely", ButtonURL: s.WebURL + link})
	})
}

type Notification struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	Link      string    `json:"link"`
	CreatedAt time.Time `json:"created_at"`
	Read      bool      `json:"read"`
}

func (s *Shop) Notifications(ctx context.Context, userID string) ([]Notification, int, error) {
	rows, err := s.DB.Query(ctx, `select id, title, body, link, created_at, read_at is not null
		from notifications where user_id = $1 order by id desc limit 50`, userID)
	if err != nil {
		return nil, 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Notification])
	if err != nil {
		return nil, 0, err
	}
	var unread int
	err = s.DB.QueryRow(ctx, `select count(*) from notifications where user_id = $1 and read_at is null`, userID).Scan(&unread)
	return list, unread, err
}

func (s *Shop) MarkRead(ctx context.Context, userID string) error {
	_, err := s.DB.Exec(ctx, `update notifications set read_at = now() where user_id = $1 and read_at is null`, userID)
	return err
}

// ownsPicture stops a seller pointing at someone else's picture or another site.
func (s *Shop) ownsPicture(storeID, url string) bool {
	return s.Owns != nil && s.Owns(storeID, url)
}

// Counts is what the dashboard shows as totals, without loading the rows.
func (s *Shop) Counts(ctx context.Context, userID string) (products, unread int, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select count(*) from products p join stores s on s.id = p.store_id where s.owner_id = $1),
		(select count(*) from notifications where user_id = $1 and read_at is null)`, userID).Scan(&products, &unread)
	return
}
