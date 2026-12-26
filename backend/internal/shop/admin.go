package shop

import (
	"context"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// A paid plan that has run out counts as free.
const livePlan = `case when u.plan <> 'free' and u.plan_expires_at < now() then 'free' else u.plan end`

type AdminOverview struct {
	Users    int `json:"users"`
	NewUsers int `json:"new_users"`
	Stores   int `json:"stores"`
	Products int `json:"products"`
	Orders   int `json:"orders"`
	Pro      int `json:"pro"`
	Business int `json:"business"`
	Waiting  int `json:"waiting"`
}

type AdminUser struct {
	Name     string    `json:"name"`
	Email    string    `json:"email"`
	Plan     string    `json:"plan"`
	JoinedAt time.Time `json:"joined_at"`
	Stores   string    `json:"stores"`
	Products int       `json:"products"`
}

func (s *Shop) AdminOverview(ctx context.Context) (o AdminOverview, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select count(*) from users),
		(select count(*) from users where created_at > now() - interval '7 days'),
		(select count(*) from stores),
		(select count(*) from products),
		(select count(*) from orders),
		(select count(*) from users u where `+livePlan+` = 'pro'),
		(select count(*) from users u where `+livePlan+` = 'business'),
		(select count(distinct lower(email)) from email_codes where purpose = 'signup' and expires_at > now())`).
		Scan(&o.Users, &o.NewUsers, &o.Stores, &o.Products, &o.Orders, &o.Pro, &o.Business, &o.Waiting)
	return
}

// AdminUsers lists the newest 100 accounts matching a name, email or store.
func (s *Shop) AdminUsers(ctx context.Context, search string) ([]AdminUser, error) {
	rows, err := s.DB.Query(ctx, `select u.full_name, u.email, `+livePlan+`, u.created_at,
			coalesce((select string_agg(name, ', ' order by created_at) from stores where owner_id = u.id), ''),
			(select count(*) from products p join stores st on st.id = p.store_id where st.owner_id = u.id)
		from users u
		where $1 = '' or strpos(lower(u.full_name), $1) > 0 or strpos(lower(u.email), $1) > 0
			or exists (select 1 from stores where owner_id = u.id and strpos(lower(name), $1) > 0)
		order by u.created_at desc limit 100`, strings.ToLower(clip(search, 80)))
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[AdminUser])
}
