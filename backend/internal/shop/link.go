package shop

import (
	"context"
	"net/http"
	"strings"
)

// A seller manages their shop from WhatsApp only after proving, with an emailed
// code, that the account is theirs. A phone number alone proves nothing about an
// account: anyone can type any number into a store.

const linkCodesPerHour = 5

// StartLink emails a code for linking a chat to the account at this address.
// The answer does not reveal whether that account exists yet.
func (s *Shop) StartLink(ctx context.Context, email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	if !emailRe.MatchString(email) || len(email) > 200 {
		return "", Bad("That doesn’t look like an email address. Please send it again.")
	}
	if err := s.canSendCodes(); err != nil {
		return "", err
	}
	var recent int
	if err := s.DB.QueryRow(ctx, `select count(*) from email_codes where purpose = 'whatsapp' and email = $1
		and sent_at > now() - interval '1 hour'`, email).Scan(&recent); err != nil {
		return "", err
	}
	if recent >= linkCodesPerHour {
		return "", fail(http.StatusTooManyRequests, "slow_down", "Too many codes for that email. Try again in an hour.")
	}
	t, code := token(32), newCode()
	if _, err := s.DB.Exec(ctx, `insert into email_codes (token_hash, purpose, email, code_hash, expires_at)
		values ($1,'whatsapp',$2,$3, now() + make_interval(mins => $4))`,
		hashToken(t), email, codeHash(t, code), codeMinutes); err != nil {
		return "", err
	}
	s.sendCode("whatsapp", email, code)
	return t, nil
}

// FinishLink checks the code and links the chat. A nil user means the address is
// proven but has no account yet: ask for a name and call SignUpByWhatsApp.
func (s *Shop) FinishLink(ctx context.Context, t, code, waID string) (email string, u *User, err error) {
	p, err := s.useCode(ctx, "whatsapp", t, code)
	if err != nil {
		return "", nil, err
	}
	var id string
	err = s.DB.QueryRow(ctx, `select id::text from users where lower(email) = $1`, p.email).Scan(&id)
	if notFound(err) == ErrNotFound {
		return p.email, nil, nil
	}
	if err != nil {
		return "", nil, err
	}
	u, err = s.link(ctx, id, waID)
	return p.email, u, err
}

// SignUpByWhatsApp makes an account for an address proven by FinishLink. It has
// no password; "Forgot password" on the website sets one.
func (s *Shop) SignUpByWhatsApp(ctx context.Context, email, name, waID string) (*User, error) {
	name = clip(name, 80)
	if name == "" {
		return nil, Bad("Please send your name.")
	}
	var id string
	err := s.DB.QueryRow(ctx, `insert into users (email, password_hash, full_name) values ($1,'',$2) returning id::text`,
		email, name).Scan(&id)
	if isUnique(err) {
		return nil, errExists
	}
	if err != nil {
		return nil, err
	}
	return s.link(ctx, id, waID)
}

// link gives the number to one account, taking it from any other.
func (s *Shop) link(ctx context.Context, userID, waID string) (*User, error) {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `update users set wa_id = null where wa_id = $1`, waID); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `update users set wa_id = $2 where id = $1`, userID, waID); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	// email only: the person should hear about it somewhere other than that chat
	s.alert(ctx, userID, "WhatsApp linked to your account",
		"The number ending "+lastDigits(waID)+" can now manage your stores and orders. If this wasn’t you, reset your password on the website to remove it.",
		"/dashboard/profile")
	return s.UserByWhatsApp(ctx, waID)
}

func lastDigits(waID string) string { return waID[max(0, len(waID)-4):] }

// UserByWhatsApp returns the account linked to this number, or ErrNotFound.
func (s *Shop) UserByWhatsApp(ctx context.Context, waID string) (*User, error) {
	u := &User{}
	err := s.DB.QueryRow(ctx, `select `+userColumns+` from users u where u.wa_id = $1`, waID).
		Scan(&u.ID, &u.Email, &u.FullName, &u.Plan, &u.StoredPlan, &u.PlanExpiresAt)
	if err != nil {
		return nil, notFound(err)
	}
	return u, nil
}

func (s *Shop) Unlink(ctx context.Context, waID string) error {
	_, err := s.DB.Exec(ctx, `update users set wa_id = null where wa_id = $1`, waID)
	return err
}
