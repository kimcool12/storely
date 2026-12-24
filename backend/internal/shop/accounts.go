package shop

import (
	"context"
	"crypto/sha256"
	"net/http"
	"regexp"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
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

var errExists = fail(http.StatusConflict, "exists", "An account with this email already exists. Log in instead.")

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
