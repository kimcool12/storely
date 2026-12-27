package shop

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// Naira formats 12500 as ₦12,500.
func Naira(n int64) string {
	s := strconv.FormatInt(n, 10)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return "₦" + s
}

type Item struct {
	ProductID int64 `json:"product_id"`
	Qty       int   `json:"qty"`
}

type NewOrder struct {
	Slug    string `json:"-"`
	Name    string `json:"name"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Payment string `json:"payment"`
	Items   []Item `json:"items"`
}

// PlaceOrder prices everything from the database, never from the client, and
// returns the order number and the buyer's private reference.
func (s *Shop) PlaceOrder(ctx context.Context, o NewOrder) (number int64, ref string, err error) {
	name, address := clip(o.Name, 80), clip(o.Address, 300)
	phone := Phone(o.Phone)
	if name == "" || address == "" || len(phone) < 8 || len(phone) > 15 {
		return 0, "", Bad("Fill in your name, a valid phone number and address.")
	}
	if o.Payment != "delivery" && o.Payment != "transfer" {
		return 0, "", Bad("Choose how you will pay.")
	}
	if len(o.Items) == 0 || len(o.Items) > 50 {
		return 0, "", Bad("Your cart is empty.")
	}
	st, err := s.Public(ctx, o.Slug)
	if err != nil {
		return 0, "", err
	}
	if !st.Active {
		return 0, "", ErrInactive
	}
	shelf, err := s.Shelf(ctx, st)
	if err != nil {
		return 0, "", err
	}
	type line struct {
		p   Product
		qty int
	}
	var lines []line
	total := st.DeliveryFee
	for _, item := range o.Items {
		i := slices.IndexFunc(shelf, func(p Product) bool { return p.ID == item.ProductID })
		if i < 0 || !shelf[i].Available || item.Qty < 1 || item.Qty > 99 {
			return 0, "", fail(http.StatusConflict, "items_unavailable", "Some items in your cart are no longer available.")
		}
		lines = append(lines, line{shelf[i], item.Qty})
		total += shelf[i].Price * int64(item.Qty)
	}

	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return 0, "", err
	}
	defer tx.Rollback(ctx)
	private := token(16)
	err = tx.QueryRow(ctx, `insert into orders (store_id, token, buyer_name, buyer_phone, buyer_address, payment,
		delivery_fee, total) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
		st.ID, private, name, phone, address, o.Payment, st.DeliveryFee, total).Scan(&number)
	if err != nil {
		return 0, "", err
	}
	for _, l := range lines {
		if _, err := tx.Exec(ctx, `insert into order_items values ($1,$2,$3,$4,$5)`,
			number, l.p.ID, l.p.Name, l.p.Price, l.qty); err != nil {
			return 0, "", err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, "", err
	}

	title := fmt.Sprintf("New order #%d", number)
	body := fmt.Sprintf("%s ordered from %s. Total %s.", name, st.Name, Naira(total))
	s.alert(ctx, st.OwnerID, title, body, "/dashboard")
	var template func(context.Context) error
	if s.SellerText != nil {
		template = func(ctx context.Context) error {
			return s.SellerText(ctx, st.WhatsApp, st.Name, strconv.FormatInt(number, 10), Naira(total))
		}
	}
	s.ping(st.OwnerID, title+"\n"+body, number, template)
	return number, fmt.Sprintf("%d-%s", number, private), nil
}

type OrderItem struct {
	Name  string `json:"name"`
	Qty   int    `json:"qty"`
	Price int64  `json:"price"`
}

type ReviewSummary struct {
	Rating int    `json:"rating"`
	Text   string `json:"text"`
}

// Order is the buyer's view, reached only with the private reference.
type Order struct {
	Number      int64          `json:"number"`
	Token       string         `json:"token"`
	Status      string         `json:"status"`
	Total       int64          `json:"total"`
	DeliveryFee int64          `json:"delivery_fee"`
	Payment     string         `json:"payment"`
	CreatedAt   time.Time      `json:"created_at"`
	ConfirmedAt *time.Time     `json:"buyer_confirmed_at"`
	Review      *ReviewSummary `json:"review"`
	Items       []OrderItem    `json:"items"`
	Store       struct {
		ID       string `json:"-"`
		OwnerID  string `json:"-"`
		Name     string `json:"name"`
		Slug     string `json:"slug"`
		WhatsApp string `json:"whatsapp_number"`
	} `json:"store"`
	buyerName string
}

func splitRef(ref string) (int64, string, error) {
	n, private, ok := strings.Cut(ref, "-")
	number, err := strconv.ParseInt(n, 10, 64)
	if !ok || err != nil || private == "" {
		return 0, "", ErrNotFound
	}
	return number, private, nil
}

func (s *Shop) Order(ctx context.Context, ref string) (*Order, error) {
	number, private, err := splitRef(ref)
	if err != nil {
		return nil, err
	}
	o := &Order{}
	var rating *int
	var text *string
	err = s.DB.QueryRow(ctx, `select o.id, o.token, o.status, o.total, o.delivery_fee, o.payment, o.created_at,
		o.buyer_confirmed_at, o.buyer_name, r.rating, r.text, s.id::text, s.owner_id::text, s.name, s.slug, s.whatsapp_number
		from orders o join stores s on s.id = o.store_id left join reviews r on r.order_id = o.id
		where o.id = $1 and o.token = $2`, number, private).
		Scan(&o.Number, &o.Token, &o.Status, &o.Total, &o.DeliveryFee, &o.Payment, &o.CreatedAt, &o.ConfirmedAt,
			&o.buyerName, &rating, &text, &o.Store.ID, &o.Store.OwnerID, &o.Store.Name, &o.Store.Slug, &o.Store.WhatsApp)
	if err != nil {
		return nil, notFound(err)
	}
	if rating != nil {
		o.Review = &ReviewSummary{*rating, *text}
	}
	rows, err := s.DB.Query(ctx, `select name, qty, price from order_items where order_id = $1`, number)
	if err != nil {
		return nil, err
	}
	o.Items, err = pgx.CollectRows(rows, pgx.RowToStructByPos[OrderItem])
	return o, err
}

type SellerItem struct {
	Name string `json:"name"`
	Qty  int    `json:"qty"`
}

type SellerOrder struct {
	ID        int64        `json:"id"`
	StoreSlug string       `json:"store_slug"`
	Buyer     string       `json:"buyer_name"`
	Phone     string       `json:"buyer_phone"`
	Address   string       `json:"buyer_address"`
	Total     int64        `json:"total"`
	Status    string       `json:"status"`
	CreatedAt time.Time    `json:"created_at"`
	Items     []SellerItem `json:"items"`
}

type Dashboard struct {
	Orders         []SellerOrder `json:"orders"`
	DeliveredTotal int           `json:"delivered_total"`
	Rating         *float64      `json:"rating"`
}

// Dashboard never includes the buyer's private token.
func (s *Shop) Dashboard(ctx context.Context, userID string) (*Dashboard, error) {
	rows, err := s.DB.Query(ctx, `select o.id, s.slug, o.buyer_name, o.buyer_phone, o.buyer_address, o.total, o.status,
		o.created_at, (select json_agg(json_build_object('name', i.name, 'qty', i.qty)) from order_items i where i.order_id = o.id)
		from orders o join stores s on s.id = o.store_id where s.owner_id = $1 order by o.created_at desc limit 50`, userID)
	if err != nil {
		return nil, err
	}
	d := &Dashboard{}
	if d.Orders, err = pgx.CollectRows(rows, pgx.RowToStructByPos[SellerOrder]); err != nil {
		return nil, err
	}
	err = s.DB.QueryRow(ctx, `select
		(select count(*) from orders o join stores s on s.id = o.store_id where s.owner_id = $1 and o.status = 'delivered'),
		(select round(avg(r.rating), 1)::float8 from reviews r join stores s on s.id = r.store_id where s.owner_id = $1 and not r.hidden)`,
		userID).Scan(&d.DeliveredTotal, &d.Rating)
	return d, err
}

// SetStatus moves an order one step: new, then confirmed, then delivered.
func (s *Shop) SetStatus(ctx context.Context, userID string, number int64, status string) error {
	from := map[string]string{"confirmed": "new", "delivered": "confirmed"}[status]
	if from == "" {
		return Bad("Unknown status.")
	}
	var private, storeName string
	err := s.DB.QueryRow(ctx, `update orders o set status = $3,
		delivered_at = case when $3 = 'delivered' then now() end
		from stores s where s.id = o.store_id and o.id = $1 and s.owner_id = $2 and o.status = $4
		returning o.token, s.name`, number, userID, status, from).Scan(&private, &storeName)
	if err != nil {
		return notFound(err)
	}
	s.tellBuyer(ctx, fmt.Sprintf("%d-%s", number, private), number, storeName, status)
	return nil
}

// tellBuyer messages a bot buyer. WhatsApp only allows a free-form message
// within 24 hours of their last one.
func (s *Shop) tellBuyer(ctx context.Context, ref string, number int64, storeName, status string) {
	if s.BuyerText == nil {
		return
	}
	s.later("buyer WhatsApp alert", func(ctx context.Context) error {
		var waID string
		err := s.DB.QueryRow(ctx, `select b.wa_id from bot_orders b join bot_sessions s on s.wa_id = b.wa_id
			where b.ref = $1 and s.last_inbound > now() - interval '23 hours'`, ref).Scan(&waID)
		if notFound(err) == ErrNotFound {
			return nil
		}
		if err != nil {
			return err
		}
		text := fmt.Sprintf("%s confirmed your order #%d.", storeName, number)
		if status == "delivered" {
			text = fmt.Sprintf("%s marked order #%d as delivered. Reply *orders* to confirm you received it.", storeName, number)
		}
		return s.BuyerText(ctx, waID, text)
	})
}

// ConfirmDelivery is the buyer saying the order arrived.
func (s *Shop) ConfirmDelivery(ctx context.Context, ref string) error {
	o, err := s.Order(ctx, ref)
	if err != nil {
		return err
	}
	if o.Status != "delivered" {
		return fail(http.StatusConflict, "not_delivered", "The seller hasn’t marked this order as delivered yet.")
	}
	tag, err := s.DB.Exec(ctx, `update orders set buyer_confirmed_at = now() where id = $1 and buyer_confirmed_at is null`, o.Number)
	if err != nil || tag.RowsAffected() == 0 {
		return err
	}
	s.Alert(ctx, o.Store.OwnerID, fmt.Sprintf("Order #%d received", o.Number),
		"The buyer confirmed it arrived.", "/dashboard")
	return s.refreshBadge(ctx, o.Store.ID)
}
