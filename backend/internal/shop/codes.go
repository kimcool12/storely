package shop

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"fmt"
	"log/slog"
	"math/big"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"

	"storely/internal/mail"
)

// Sign-up and password reset both prove who owns an email with a 6-digit code.
// The browser holds a secret token, the inbox holds the code, and both are
// needed: someone else's sign-up cannot swap in their password under your code.

const (
	codeMinutes = 10
	maxTries    = 5
	maxSends    = 5
)

var errCode = &Error{http.StatusBadRequest, "wrong_code", "That code is wrong or has expired."}

func newCode() string {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		panic(err) // no randomness, no safe codes
	}
	return fmt.Sprintf("%06d", n.Int64())
}

func codeHash(token, code string) []byte {
	h := sha256.Sum256([]byte(token + ":" + code))
	return h[:]
}

func (s *Shop) canSendCodes() error {
	if s.Mail == nil && !strings.HasPrefix(s.WebURL, "http://") {
		return fail(http.StatusServiceUnavailable, "no_email", "We can’t send email right now. Please try again later.")
	}
	return nil
}

func (s *Shop) sendCode(purpose, email, code string) {
	if s.Mail == nil {
		slog.Info("development email code", "email", email, "code", code)
		return
	}
	m := mail.Message{To: email, Code: code,
		Subject: code + " is your Storely code",
		Heading: "Confirm your email",
		Text:    "Enter this code to finish creating your Storely account.",
	}
	switch purpose {
	case "reset":
		m.Heading = "Reset your password"
		m.Text = "Enter this code to set a new password."
	case "whatsapp":
		m.Heading = "Link your WhatsApp"
		m.Text = "Send this code in your Storely WhatsApp chat to manage your shop from there."
	}
	m.Footnote = fmt.Sprintf("The code works for %d minutes. If you didn’t ask for it, ignore this email. Never share it with anyone.", codeMinutes)
	s.later(purpose+" email", func(context.Context) error { return s.Mail(m) })
}

// StartSignUp checks the details and emails a code. The account is only made
// once the code comes back.
func (s *Shop) StartSignUp(ctx context.Context, name, email, password string) (string, error) {
	name, email = clip(name, 80), strings.ToLower(strings.TrimSpace(email))
	if name == "" || !emailRe.MatchString(email) || len(email) > 200 {
		return "", Bad("Enter your name and a valid email.")
	}
	if err := checkPassword(password); err != nil {
		return "", err
	}
	if err := s.canSendCodes(); err != nil {
		return "", err
	}
	var taken bool
	if err := s.DB.QueryRow(ctx, `select exists(select 1 from users where lower(email) = $1)`, email).Scan(&taken); err != nil {
		return "", err
	}
	if taken {
		return "", errExists
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	t, code := token(32), newCode()
	if _, err := s.DB.Exec(ctx, `insert into email_codes (token_hash, purpose, email, full_name, password_hash, code_hash, expires_at)
		values ($1,'signup',$2,$3,$4,$5, now() + make_interval(mins => $6))`,
		hashToken(t), email, name, string(hash), codeHash(t, code), codeMinutes); err != nil {
		return "", err
	}
	s.sendCode("signup", email, code)
	return t, nil
}

// ForgotPassword emails a code. The answer is the same whether or not the email
// has an account.
func (s *Shop) ForgotPassword(ctx context.Context, email string) (string, error) {
	if err := s.canSendCodes(); err != nil {
		return "", err
	}
	t := token(32)
	var id, to string
	err := s.DB.QueryRow(ctx, `select id::text, email from users where lower(email) = lower($1)`,
		strings.TrimSpace(email)).Scan(&id, &to)
	if notFound(err) == ErrNotFound {
		return t, nil
	}
	if err != nil {
		return "", err
	}
	code := newCode()
	if _, err := s.DB.Exec(ctx, `insert into email_codes (token_hash, purpose, email, user_id, code_hash, expires_at)
		values ($1,'reset',$2,$3,$4, now() + make_interval(mins => $5))`,
		hashToken(t), to, id, codeHash(t, code), codeMinutes); err != nil {
		return "", err
	}
	s.sendCode("reset", to, code)
	return t, nil
}

// ResendCode sends a fresh code for the same request, at most every 30 seconds.
// It stays quiet when it does nothing, so it cannot be used to probe accounts.
func (s *Shop) ResendCode(ctx context.Context, t string) error {
	code := newCode()
	var purpose, email string
	err := s.DB.QueryRow(ctx, `update email_codes set code_hash = $2, sends = sends + 1, sent_at = now(),
		expires_at = now() + make_interval(mins => $3)
		where token_hash = $1 and expires_at > now() and sends < $4 and sent_at < now() - interval '30 seconds'
		returning purpose, email`, hashToken(t), codeHash(t, code), codeMinutes, maxSends).Scan(&purpose, &email)
	if notFound(err) == ErrNotFound {
		return nil
	}
	if err != nil {
		return err
	}
	s.sendCode(purpose, email, code)
	return nil
}

type pending struct {
	email, name, passwordHash, userID string
}

// useCode checks a code once. Every try counts, right or wrong.
func (s *Shop) useCode(ctx context.Context, purpose, t, code string) (p pending, err error) {
	var want []byte
	err = s.DB.QueryRow(ctx, `update email_codes set attempts = attempts + 1
		where token_hash = $1 and purpose = $2 and expires_at > now() and attempts < $3
		returning code_hash, email, full_name, password_hash, coalesce(user_id::text, '')`,
		hashToken(t), purpose, maxTries).Scan(&want, &p.email, &p.name, &p.passwordHash, &p.userID)
	if notFound(err) == ErrNotFound {
		return p, errCode
	}
	if err != nil {
		return p, err
	}
	if subtle.ConstantTimeCompare(want, codeHash(t, strings.TrimSpace(code))) != 1 {
		return p, errCode
	}
	tag, err := s.DB.Exec(ctx, `delete from email_codes where token_hash = $1`, hashToken(t))
	if err == nil && tag.RowsAffected() != 1 {
		err = errCode // another request used it first
	}
	return p, err
}

// VerifySignUp creates the account and logs it in.
func (s *Shop) VerifySignUp(ctx context.Context, t, code string) (session string, err error) {
	p, err := s.useCode(ctx, "signup", t, code)
	if err != nil {
		return "", err
	}
	var id string
	err = s.DB.QueryRow(ctx, `insert into users (email, password_hash, full_name) values ($1,$2,$3) returning id::text`,
		p.email, p.passwordHash, p.name).Scan(&id)
	if isUnique(err) {
		return "", errExists
	}
	if err != nil {
		return "", err
	}
	return s.newSession(ctx, id)
}

// ResetPassword sets the new password and logs out every other device.
func (s *Shop) ResetPassword(ctx context.Context, t, code, password string) (session string, err error) {
	if err := checkPassword(password); err != nil {
		return "", err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	p, err := s.useCode(ctx, "reset", t, code)
	if err != nil {
		return "", err
	}
	// a reset also removes a linked WhatsApp, in case that is how someone got in
	if _, err := s.DB.Exec(ctx, `update users set password_hash = $2, wa_id = null where id = $1`, p.userID, string(hash)); err != nil {
		return "", err
	}
	if _, err := s.DB.Exec(ctx, `delete from sessions where user_id = $1`, p.userID); err != nil {
		return "", err
	}
	return s.newSession(ctx, p.userID)
}
