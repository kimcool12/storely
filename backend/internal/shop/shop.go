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
	"regexp"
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
	"pro":      {3000, 3, 0},
	"business": {5000, 0, 0},
}

type Shop struct {
	DB     *pgxpool.Pool
	WebURL string
	// Optional ways of reaching people; nil switches that channel off.
	Mail       func(mail.Message) error
	SellerText func(ctx context.Context, number, store, order, total string) error
	BuyerText  func(ctx context.Context, waID, text string) error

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

// OwnUpload reports whether url is a file this server saved for that store.
func OwnUpload(storeID, url string) bool {
	name, ok := strings.CutPrefix(url, "/uploads/"+storeID+"/")
	return ok && uploadName.MatchString(name)
}

var uploadName = regexp.MustCompile(`^[0-9a-f]{32}\.(jpg|png)$`)

// Alert records something a seller should know and emails it to them.
func (s *Shop) Alert(ctx context.Context, userID, title, body, link string) {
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
