package shop

import (
	"context"
	"crypto/sha256"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"

	"storely/internal/mail"
)

const SessionLife = 30 * 24 * time.Hour

var emailRe = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)

type User struct {
	ID            string     `json:"id"`
	Email         string     `json:"email"`
	FullName      string     `json:"full_name"`
	Plan          string     `json:"plan"`        // what applies today
	StoredPlan    string     `json:"stored_plan"` // what was last bought
	PlanExpiresAt *time.Time `json:"plan_expires_at"`
}

// effectivePlan is SQL for the plan that applies right now to users u.
const effectivePlan = `case when u.plan <> 'free' and (u.plan_expires_at is null or u.plan_expires_at > now())
	then u.plan else 'free' end`

const userColumns = `u.id::text, u.email, u.full_name, ` + effectivePlan + `, u.plan, u.plan_expires_at`

func hashToken(t string) []byte {
	h := sha256.Sum256([]byte(t))
	return h[:]
}

func checkPassword(password string) error {
	if len(password) < 8 || len(password) > 72 {
		return Bad("Use a password of 8 to 72 characters.")
	}
	return nil
}

// SignUp creates an account and logs it in.
func (s *Shop) SignUp(ctx context.Context, name, email, password string) (session string, err error) {
	name, email = clip(name, 80), strings.ToLower(strings.TrimSpace(email))
	if name == "" || !emailRe.MatchString(email) || len(email) > 200 {
		return "", Bad("Enter your name and a valid email.")
	}
	if err := checkPassword(password); err != nil {
		return "", err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	var id string
	err = s.DB.QueryRow(ctx, `insert into users (email, password_hash, full_name) values ($1,$2,$3) returning id::text`,
		email, string(hash), name).Scan(&id)
	if isUnique(err) {
		return "", fail(http.StatusConflict, "exists", "An account with this email already exists. Log in instead.")
	}
	if err != nil {
		return "", err
	}
	return s.newSession(ctx, id)
}

// used so an unknown email takes as long to reject as a wrong password
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("not a real password"), bcrypt.DefaultCost)

func (s *Shop) Login(ctx context.Context, email, password string) (session string, err error) {
	var id, hash string
	err = s.DB.QueryRow(ctx, `select id::text, password_hash from users where lower(email) = lower($1)`,
		strings.TrimSpace(email)).Scan(&id, &hash)
	if notFound(err) == ErrNotFound {
		hash = string(dummyHash)
	} else if err != nil {
		return "", err
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) != nil || id == "" {
		return "", fail(http.StatusUnauthorized, "wrong_login", "Wrong email or password.")
	}
	return s.newSession(ctx, id)
}

func (s *Shop) newSession(ctx context.Context, userID string) (string, error) {
	t := token(32)
	_, err := s.DB.Exec(ctx, `insert into sessions (token_hash, user_id, expires_at) values ($1,$2,$3)`,
		hashToken(t), userID, time.Now().Add(SessionLife))
	return t, err
}

// UserBySession returns the logged-in user, or ErrNotFound.
func (s *Shop) UserBySession(ctx context.Context, session string) (*User, error) {
	u := &User{}
	err := s.DB.QueryRow(ctx, `select `+userColumns+` from sessions s join users u on u.id = s.user_id
		where s.token_hash = $1 and s.expires_at > now()`, hashToken(session)).
		Scan(&u.ID, &u.Email, &u.FullName, &u.Plan, &u.StoredPlan, &u.PlanExpiresAt)
	return u, notFound(err)
}

func (s *Shop) Logout(ctx context.Context, session string) error {
	_, err := s.DB.Exec(ctx, `delete from sessions where token_hash = $1`, hashToken(session))
	return err
}

func (s *Shop) Rename(ctx context.Context, userID, name string) error {
	name = clip(name, 80)
	if name == "" {
		return Bad("Enter your name.")
	}
	_, err := s.DB.Exec(ctx, `update users set full_name = $2 where id = $1`, userID, name)
	return err
}

// ForgotPassword emails a one-hour link. It never says whether the email exists.
func (s *Shop) ForgotPassword(ctx context.Context, email string) error {
	var id, to string
	err := s.DB.QueryRow(ctx, `select id::text, email from users where lower(email) = lower($1)`,
		strings.TrimSpace(email)).Scan(&id, &to)
	if notFound(err) == ErrNotFound {
		return nil
	}
	if err != nil {
		return err
	}
	t := token(32)
	if _, err := s.DB.Exec(ctx, `insert into password_resets values ($1,$2, now() + interval '1 hour')`,
		hashToken(t), id); err != nil {
		return err
	}
	if s.Mail == nil && strings.HasPrefix(s.WebURL, "http://") {
		slog.Info("development reset link", "url", s.WebURL+"/reset-password?token="+t)
	}
	if s.Mail != nil {
		s.later("reset email", func(context.Context) error {
			return s.Mail(mail.Message{To: to, Subject: "Reset your Storely password", Heading: "Reset your password",
				Text:       "Open this link within an hour to set a new password.",
				ButtonText: "Set a new password", ButtonURL: s.WebURL + "/reset-password?token=" + t})
		})
	}
	return nil
}

// ResetPassword uses the link once and logs out every device.
func (s *Shop) ResetPassword(ctx context.Context, resetToken, password string) (session string, err error) {
	if err := checkPassword(password); err != nil {
		return "", err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	var id string
	err = s.DB.QueryRow(ctx, `delete from password_resets where token_hash = $1 and expires_at > now()
		returning user_id::text`, hashToken(resetToken)).Scan(&id)
	if notFound(err) == ErrNotFound {
		return "", Bad("This link has expired. Request a new one.")
	}
	if err != nil {
		return "", err
	}
	if _, err := s.DB.Exec(ctx, `update users set password_hash = $2 where id = $1`, id, string(hash)); err != nil {
		return "", err
	}
	if _, err := s.DB.Exec(ctx, `delete from sessions where user_id = $1`, id); err != nil {
		return "", err
	}
	return s.newSession(ctx, id)
}
