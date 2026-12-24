package shop

import (
	"context"
	"encoding/json"
	"time"

	"github.com/jackc/pgx/v5"
)

// Claim reports whether this WhatsApp message id is new.
func (s *Shop) Claim(ctx context.Context, id string) (bool, error) {
	tag, err := s.DB.Exec(ctx, `insert into bot_messages (id) values ($1) on conflict do nothing`, id)
	return tag.RowsAffected() == 1, err
}

// LoadSession fills v with the saved conversation, if there is one.
func (s *Shop) LoadSession(ctx context.Context, waID string, v any) error {
	var raw []byte
	err := s.DB.QueryRow(ctx, `select data from bot_sessions where wa_id = $1`, waID).Scan(&raw)
	if notFound(err) == ErrNotFound {
		return nil
	}
	if err != nil {
		return err
	}
	return json.Unmarshal(raw, v)
}

func (s *Shop) SaveSession(ctx context.Context, waID string, v any) error {
	raw, err := json.Marshal(v)
	if err != nil {
		return err
	}
	_, err = s.DB.Exec(ctx, `insert into bot_sessions (wa_id, data) values ($1, $2)
		on conflict (wa_id) do update set data = excluded.data, last_inbound = now()`, waID, string(raw))
	return err
}

func (s *Shop) RememberOrder(ctx context.Context, ref, waID string) error {
	_, err := s.DB.Exec(ctx, `insert into bot_orders (ref, wa_id) values ($1,$2) on conflict do nothing`, ref, waID)
	return err
}

// OrderRefs lists this number's newest orders placed in the bot.
func (s *Shop) OrderRefs(ctx context.Context, waID string, limit int) ([]string, error) {
	rows, err := s.DB.Query(ctx, `select ref from bot_orders where wa_id = $1 order by created_at desc limit $2`, waID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func (s *Shop) OrdersSince(ctx context.Context, waID string, since time.Time) (n int, err error) {
	err = s.DB.QueryRow(ctx, `select count(*) from bot_orders where wa_id = $1 and created_at > $2`, waID, since).Scan(&n)
	return
}
