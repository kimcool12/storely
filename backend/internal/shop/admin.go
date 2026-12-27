package shop

// What the people running Storely can see and do. Only server.admin calls these.

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// plan in force today, for queries over users u
const livePlan = `(` + effectivePlan + `)`

func rowsOf[T any](ctx context.Context, s *Shop, sql string, args ...any) ([]T, error) {
	rows, err := s.DB.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[T])
	if list == nil {
		list = []T{} // the page expects a list, not null
	}
	return list, err
}

func term(search string) string { return strings.ToLower(clip(search, 80)) }

type AdminOverview struct {
	Users    int        `json:"users"`
	NewUsers int        `json:"new_users"`
	Stores   int        `json:"stores"`
	Products int        `json:"products"`
	Orders   int        `json:"orders"`
	Free     int        `json:"free"`
	Pro      int        `json:"pro"`
	Business int        `json:"business"`
	Waiting  int        `json:"waiting"`
	Reported int        `json:"reported"`
	Recent   []AdminPay `json:"recent"`
}

type AdminPay struct {
	Name   string    `json:"name"`
	Email  string    `json:"email"`
	Plan   string    `json:"plan"`
	Months int       `json:"months"`
	Amount int64     `json:"amount"`
	Status string    `json:"status"`
	Date   time.Time `json:"date"`
}

const paySelect = `select u.full_name, u.email, p.plan, p.months, p.amount, p.status, coalesce(p.paid_at, p.created_at)
	from payments p join users u on u.id = p.user_id `

func (s *Shop) AdminOverview(ctx context.Context) (o AdminOverview, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select count(*) from users),
		(select count(*) from users where created_at > now() - interval '7 days'),
		(select count(*) from stores),
		(select count(*) from products),
		(select count(*) from orders),
		(select count(*) from users u where `+livePlan+` = 'free'),
		(select count(*) from users u where `+livePlan+` = 'pro'),
		(select count(*) from users u where `+livePlan+` = 'business'),
		(select count(distinct email) from email_codes where purpose = 'signup' and expires_at > now()),
		(select count(distinct (kind, item_id)) from reports)`).
		Scan(&o.Users, &o.NewUsers, &o.Stores, &o.Products, &o.Orders, &o.Free, &o.Pro, &o.Business, &o.Waiting, &o.Reported)
	if err != nil {
		return o, err
	}
	o.Recent, err = rowsOf[AdminPay](ctx, s, paySelect+`order by p.created_at desc limit 8`)
	return o, err
}

type AdminUser struct {
	Name     string    `json:"name"`
	Email    string    `json:"email"`
	Plan     string    `json:"plan"`
	JoinedAt time.Time `json:"joined_at"`
	Stores   string    `json:"stores"`
	Products int       `json:"products"`
}

// AdminUsers lists the newest 100 accounts matching a name, email or store.
func (s *Shop) AdminUsers(ctx context.Context, search string) ([]AdminUser, error) {
	return rowsOf[AdminUser](ctx, s, `select u.full_name, u.email, `+livePlan+`, u.created_at,
			coalesce((select string_agg(name, ', ' order by created_at) from stores where owner_id = u.id), ''),
			(select count(*) from products p join stores st on st.id = p.store_id where st.owner_id = u.id)
		from users u
		where $1 = '' or strpos(lower(u.full_name), $1) > 0 or strpos(lower(u.email), $1) > 0
			or exists (select 1 from stores where owner_id = u.id and strpos(lower(name), $1) > 0)
		order by u.created_at desc limit 100`, term(search))
}

type AdminStore struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Slug      string `json:"slug"`
	Owner     string `json:"owner"`
	City      string `json:"city"`
	Products  int    `json:"products"`
	Orders    int    `json:"orders"`
	Suspended bool   `json:"suspended"`
}

func (s *Shop) AdminStores(ctx context.Context, search string) ([]AdminStore, error) {
	return rowsOf[AdminStore](ctx, s, `select st.id::text, st.name, st.slug, u.full_name, st.city,
			(select count(*) from products where store_id = st.id),
			(select count(*) from orders where store_id = st.id), st.suspended
		from stores st join users u on u.id = st.owner_id
		where $1 = '' or strpos(lower(st.name), $1) > 0 or strpos(st.slug, $1) > 0
			or strpos(lower(u.full_name), $1) > 0 or strpos(lower(st.city), $1) > 0
		order by st.created_at desc limit 100`, term(search))
}

type AdminPayments struct {
	PaidThisMonth int64      `json:"paid_this_month"`
	Pending       int        `json:"pending"`
	Failed        int        `json:"failed"`
	Expiring      int        `json:"expiring"`
	Payments      []AdminPay `json:"payments"`
}

func (s *Shop) AdminPayments(ctx context.Context, search string) (p AdminPayments, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select coalesce(sum(amount), 0) from payments where status = 'paid' and paid_at >= date_trunc('month', now())),
		(select count(*) from payments where status = 'pending'),
		(select count(*) from payments where status = 'failed'),
		(select count(*) from users where plan <> 'free' and plan_expires_at between now() and now() + interval '7 days')`).
		Scan(&p.PaidThisMonth, &p.Pending, &p.Failed, &p.Expiring)
	if err != nil {
		return p, err
	}
	p.Payments, err = rowsOf[AdminPay](ctx, s, paySelect+`where $1 = '' or strpos(lower(u.full_name), $1) > 0
		or strpos(lower(u.email), $1) > 0 order by p.created_at desc limit 100`, term(search))
	return p, err
}

type AdminSignUp struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Codes   int    `json:"codes"`
	Waiting bool   `json:"waiting"` // false once the latest code has expired
}

// AdminSignUps lists people who asked for a code but have no account yet.
func (s *Shop) AdminSignUps(ctx context.Context, search string) ([]AdminSignUp, error) {
	return rowsOf[AdminSignUp](ctx, s, `select (array_agg(full_name order by sent_at desc))[1], email,
			sum(sends)::int, max(expires_at) > now()
		from email_codes c where purpose = 'signup'
			and not exists (select 1 from users where lower(email) = c.email)
			and ($1 = '' or strpos(lower(full_name), $1) > 0 or strpos(email, $1) > 0)
		group by email order by max(sent_at) desc limit 100`, term(search))
}

type AdminUsage struct {
	Visits        int            `json:"visits"`
	ActiveSellers int            `json:"active_sellers"`
	Orders        int            `json:"orders"`
	Popular       []PopularStore `json:"popular"`
}

type PopularStore struct {
	Name   string `json:"name"`
	Slug   string `json:"slug"`
	Visits int    `json:"visits"`
	Orders int    `json:"orders"`
}

const thisWeek = `now() - interval '7 days'`

// AdminUsage covers the last seven days. An active seller added a product or
// received an order in that time.
func (s *Shop) AdminUsage(ctx context.Context) (u AdminUsage, err error) {
	err = s.DB.QueryRow(ctx, `select
		(select coalesce(sum(visits), 0) from store_visits where day > current_date - 7),
		(select count(distinct owner_id) from stores st where
			exists (select 1 from orders where store_id = st.id and created_at > `+thisWeek+`)
			or exists (select 1 from products where store_id = st.id and created_at > `+thisWeek+`)),
		(select count(*) from orders where created_at > `+thisWeek+`)`).Scan(&u.Visits, &u.ActiveSellers, &u.Orders)
	if err != nil {
		return u, err
	}
	u.Popular, err = rowsOf[PopularStore](ctx, s, `select name, slug, visits, orders from (
			select st.name, st.slug,
				(select coalesce(sum(visits), 0)::int from store_visits where store_id = st.id and day > current_date - 7) visits,
				(select count(*)::int from orders where store_id = st.id and created_at > `+thisWeek+`) orders
			from stores st) x
		where visits > 0 or orders > 0 order by visits desc, orders desc limit 10`)
	return u, err
}

// Visit counts one buyer opening a store.
func (s *Shop) Visit(ctx context.Context, slug string) error {
	_, err := s.DB.Exec(ctx, `insert into store_visits (store_id) select id from stores where slug = $1
		on conflict (store_id, day) do update set visits = store_visits.visits + 1`, slug)
	return err
}

// ---- reports and moderation ----

var ReportReasons = []string{"Scam or fake", "Offensive", "Not allowed for sale", "Wrong information"}

const maxReports = 20 // per item; more adds nothing

var moderated = map[string]string{"product": "products", "review": "reviews"}

// Report records a buyer's complaint about a product or review.
func (s *Shop) Report(ctx context.Context, kind string, id int64, reason string) error {
	table := moderated[kind]
	if table == "" || !slices.Contains(ReportReasons, reason) {
		return Bad("Choose what is wrong.")
	}
	// table comes from the map above, never from input
	tag, err := s.DB.Exec(ctx, `insert into reports (kind, item_id, store_id, reason)
		select $1, i.id, i.store_id, $3 from `+table+` i where i.id = $2
			and (select count(*) from reports where kind = $1 and item_id = $2) < $4`, kind, id, reason, maxReports)
	if err != nil || tag.RowsAffected() > 0 {
		return err
	}
	var exists bool
	err = s.DB.QueryRow(ctx, `select exists(select 1 from `+table+` where id = $1)`, id).Scan(&exists)
	if err == nil && !exists {
		err = ErrNotFound
	}
	return err
}

type Flagged struct {
	Kind    string `json:"kind"`
	ID      int64  `json:"id"`
	Item    string `json:"item"`
	Store   string `json:"store"`
	Reasons string `json:"reasons"`
	Reports int    `json:"reports"`
	Hidden  bool   `json:"hidden"`
}

// AdminFlagged lists everything reported or already hidden.
func (s *Shop) AdminFlagged(ctx context.Context, search string) ([]Flagged, error) {
	return rowsOf[Flagged](ctx, s, `with flags as (
			select kind, item_id, string_agg(distinct reason, ', ') reasons, count(*)::int n, max(created_at) latest
			from reports group by kind, item_id)
		select * from (
			select 'product' kind, p.id, p.name item, st.name store, coalesce(f.reasons, ''), coalesce(f.n, 0), p.hidden
			from products p join stores st on st.id = p.store_id
				left join flags f on f.kind = 'product' and f.item_id = p.id
			where p.hidden or f.n > 0
			union all
			select 'review', r.id, r.rating || '★ ' || r.reviewer_name || ': ' || left(r.text, 100), st.name,
				coalesce(f.reasons, ''), coalesce(f.n, 0), r.hidden
			from reviews r join stores st on st.id = r.store_id
				left join flags f on f.kind = 'review' and f.item_id = r.id
			where r.hidden or f.n > 0
		) x
		where $1 = '' or strpos(lower(item), $1) > 0 or strpos(lower(store), $1) > 0
		order by hidden, 6 desc limit 100`, term(search))
}

func (s *Shop) note(ctx context.Context, admin, action, item string) error {
	_, err := s.DB.Exec(ctx, `insert into admin_log (admin_email, action, item) values ($1,$2,$3)`, admin, action, item)
	return err
}

// Moderate hides or restores an item, or dismisses the reports against it.
func (s *Shop) Moderate(ctx context.Context, admin, kind string, id int64, action string) error {
	table := moderated[kind]
	if table == "" || (action != "hide" && action != "restore" && action != "dismiss") {
		return Bad("Unknown action.")
	}
	name := map[string]string{"product": "i.name", "review": "'review by ' || i.reviewer_name"}[kind]
	var item, storeID, owner string
	err := s.DB.QueryRow(ctx, `select `+name+` || ' (' || st.name || ')', st.id::text, st.owner_id::text
		from `+table+` i join stores st on st.id = i.store_id where i.id = $1`, id).Scan(&item, &storeID, &owner)
	if err != nil {
		return notFound(err)
	}
	if action != "dismiss" {
		if _, err := s.DB.Exec(ctx, `update `+table+` set hidden = $2 where id = $1`, id, action == "hide"); err != nil {
			return err
		}
	}
	// a decision has been made, so these reports are answered
	if _, err := s.DB.Exec(ctx, `delete from reports where kind = $1 and item_id = $2`, kind, id); err != nil {
		return err
	}
	if kind == "review" {
		if err := s.refreshBadge(ctx, storeID); err != nil {
			return err
		}
	}
	verb := map[string]string{"hide": "Hid", "restore": "Restored", "dismiss": "Dismissed reports on"}[action]
	if action == "hide" {
		s.Alert(ctx, owner, "Storely hid a "+kind,
			fmt.Sprintf("%s no longer shows to buyers. Reply to this email if you think this is a mistake.", item), "/dashboard")
	}
	return s.note(ctx, admin, verb, item)
}

// SetSuspended switches a store off for buyers, or back on.
func (s *Shop) SetSuspended(ctx context.Context, admin, storeID string, suspended bool) error {
	var name, owner string
	err := s.DB.QueryRow(ctx, `update stores set suspended = $2 where id = $1 and suspended <> $2
		returning name, owner_id::text`, storeID, suspended).Scan(&name, &owner)
	if notFound(err) == ErrNotFound {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	action, title, body := "Restored store", "Your store is back on", name+" is taking orders again."
	if suspended {
		action, title = "Suspended store", "Your store was suspended"
		body = name + " is switched off for buyers. Reply to this email if you think this is a mistake."
	}
	s.Alert(ctx, owner, title, body, "/dashboard")
	return s.note(ctx, admin, action, name)
}

type LogEntry struct {
	When   time.Time `json:"when"`
	Admin  string    `json:"admin"`
	Action string    `json:"action"`
	Item   string    `json:"item"`
}

func (s *Shop) AdminLog(ctx context.Context, search string) ([]LogEntry, error) {
	return rowsOf[LogEntry](ctx, s, `select created_at, admin_email, action, item from admin_log
		where $1 = '' or strpos(lower(action || ' ' || item || ' ' || admin_email), $1) > 0
		order by id desc limit 100`, term(search))
}
