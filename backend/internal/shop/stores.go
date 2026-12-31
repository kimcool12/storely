package shop

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
)

var (
	slugRe     = regexp.MustCompile(`^[a-z0-9-]{3,40}$`)
	colorRe    = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	Categories = []string{"Fashion", "Gadgets", "Food", "Beauty", "Other"}
)

type Store struct {
	ID          string `json:"id"`
	OwnerID     string `json:"-"`
	Name        string `json:"name"`
	Slug        string `json:"slug"`
	Category    string `json:"category"`
	City        string `json:"city"`
	WhatsApp    string `json:"whatsapp_number"`
	DeliveryFee int64  `json:"delivery_fee"`
	Verified    bool   `json:"verified"`
	BrandColor  string `json:"brand_color"`
	LogoURL     string `json:"logo_url"`
	Greeting    string `json:"greeting"`
	Active      bool   `json:"active"` // false when the plan has no room for it
	Paid        bool   `json:"paid"`
	Plan        string `json:"plan"`
	Theme       Theme  `json:"theme"`
	Suspended   bool   `json:"suspended"` // switched off by Storely
	// how many of its products the plan shows; 0 means all
	ProductLimit int `json:"-"`
}

const storeSelect = `select s.id::text, s.owner_id::text, s.name, s.slug, s.category, s.city, s.whatsapp_number,
	s.delivery_fee, s.verified, coalesce(s.brand_color,''), coalesce(s.logo_url,''), coalesce(s.greeting,''), s.theme, s.suspended,
	(select count(*) from stores o where o.owner_id = s.owner_id and (o.created_at, o.id) < (s.created_at, s.id)),
	` + effectivePlan + `
	from stores s join users u on u.id = s.owner_id `

func scanStore(row pgx.CollectableRow) (Store, error) {
	var s Store
	var older int
	var planName string
	err := row.Scan(&s.ID, &s.OwnerID, &s.Name, &s.Slug, &s.Category, &s.City, &s.WhatsApp, &s.DeliveryFee,
		&s.Verified, &s.BrandColor, &s.LogoURL, &s.Greeting, &s.Theme, &s.Suspended, &older, &planName)
	p := Plans[planName]
	s.Active = !s.Suspended && (p.Stores == 0 || older < p.Stores)
	s.Paid = planName != "free"
	s.Plan = planName
	s.ProductLimit = p.Products
	return s, err
}

func (s *Shop) stores(ctx context.Context, where string, arg any) ([]Store, error) {
	rows, err := s.DB.Query(ctx, storeSelect+where, arg)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, scanStore)
	return list, notFound(err)
}

// MyStores lists a seller's stores, oldest first, with all their branding.
func (s *Shop) MyStores(ctx context.Context, userID string) ([]Store, error) {
	return s.stores(ctx, `where s.owner_id = $1 order by s.created_at, s.id`, userID)
}

// Public is what a buyer may see: branding only shows on paid plans.
func (s *Shop) Public(ctx context.Context, slug string) (*Store, error) {
	list, err := s.stores(ctx, `where s.slug = $1`, slug)
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, ErrNotFound
	}
	st := &list[0]
	if !st.Paid {
		st.BrandColor, st.LogoURL, st.Greeting, st.Theme = "", "", "", Theme{}
	}
	if st.Plan != "business" {
		// kept for when they upgrade again, but not shown
		st.Theme = st.Theme.withoutBuilder()
	}
	return st, nil
}

// Owned returns the store only if this user owns it.
func (s *Shop) Owned(ctx context.Context, userID, storeID string) (*Store, error) {
	list, err := s.MyStores(ctx, userID)
	if err != nil {
		return nil, err
	}
	for i := range list {
		if list[i].ID == storeID {
			return &list[i], nil
		}
	}
	return nil, ErrNotFound
}

type StoreInput struct {
	Name, Slug, Category, City, WhatsApp, BrandColor, LogoURL, Greeting *string
	DeliveryFee                                                         *int64
	Theme                                                               *Theme
}

func (in *StoreInput) UnmarshalJSON(raw []byte) error {
	var v struct {
		Name        *string `json:"name"`
		Slug        *string `json:"slug"`
		Category    *string `json:"category"`
		City        *string `json:"city"`
		WhatsApp    *string `json:"whatsapp_number"`
		BrandColor  *string `json:"brand_color"`
		LogoURL     *string `json:"logo_url"`
		Greeting    *string `json:"greeting"`
		DeliveryFee *int64  `json:"delivery_fee"`
		Theme       *Theme  `json:"theme"`
	}
	err := json.Unmarshal(raw, &v)
	*in = StoreInput{v.Name, v.Slug, v.Category, v.City, v.WhatsApp, v.BrandColor, v.LogoURL, v.Greeting, v.DeliveryFee, v.Theme}
	return err
}

// values checks the fields that were sent and returns the columns to write.
func (in StoreInput) values(s *Shop, st *Store) (map[string]any, error) {
	out := map[string]any{}
	text := func(column string, v *string, max int, what string) error {
		if v == nil {
			return nil
		}
		t := clip(*v, max)
		if t == "" {
			return Bad("Enter " + what + ".")
		}
		out[column] = t
		return nil
	}
	if err := text("name", in.Name, 80, "a store name"); err != nil {
		return nil, err
	}
	if err := text("city", in.City, 80, "a city"); err != nil {
		return nil, err
	}
	if in.Slug != nil {
		if !slugRe.MatchString(*in.Slug) {
			return nil, Bad("Use 3 to 40 letters, numbers or hyphens.")
		}
		out["slug"] = *in.Slug
	}
	if in.Category != nil {
		if !slices.Contains(Categories, *in.Category) {
			return nil, Bad("Pick a category.")
		}
		out["category"] = *in.Category
	}
	if in.WhatsApp != nil {
		p := Phone(*in.WhatsApp)
		if !validPhone(p) {
			return nil, Bad("Enter a valid WhatsApp number.")
		}
		out["whatsapp_number"] = p
	}
	if in.DeliveryFee != nil {
		if *in.DeliveryFee < 0 || *in.DeliveryFee > 1_000_000 {
			return nil, Bad("Enter a sensible delivery fee.")
		}
		out["delivery_fee"] = *in.DeliveryFee
	}
	if in.BrandColor != nil || in.LogoURL != nil || in.Greeting != nil || in.Theme != nil {
		if st == nil || !st.Paid {
			return nil, fail(http.StatusPaymentRequired, "plan", "Your own store design needs the Pro or Business plan.")
		}
		if in.Theme != nil {
			theme, err := in.Theme.clean(s, st.ID)
			if err != nil {
				return nil, err
			}
			if st.Plan != "business" && !theme.sameBuilder(st.Theme) {
				return nil, fail(http.StatusPaymentRequired, "plan", "The website builder needs the Business plan.")
			}
			out["theme"] = theme
		}
		if c := in.BrandColor; c != nil {
			if !colorRe.MatchString(*c) {
				return nil, Bad("Pick a colour.")
			}
			out["brand_color"] = *c
		}
		if l := in.LogoURL; l != nil {
			if *l != "" && !s.ownsPicture(st.ID, *l) {
				return nil, Bad("Upload your logo first.")
			}
			out["logo_url"] = *l
		}
		if g := in.Greeting; g != nil {
			out["greeting"] = clip(*g, 300)
		}
	}
	return out, nil
}

var slugTaken = &Error{http.StatusConflict, "slug_taken", "That link is taken. Try another."}

func (s *Shop) CreateStore(ctx context.Context, u *User, in StoreInput) (string, error) {
	v, err := in.values(s, nil)
	if err != nil {
		return "", err
	}
	for _, k := range []string{"name", "slug", "category", "city", "whatsapp_number"} {
		if v[k] == nil {
			return "", Bad("Fill in every field.")
		}
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)
	// the row lock stops two requests both slipping under the limit
	var count int
	if _, err := tx.Exec(ctx, `select 1 from users where id = $1 for update`, u.ID); err != nil {
		return "", err
	}
	if err := tx.QueryRow(ctx, `select count(*) from stores where owner_id = $1`, u.ID).Scan(&count); err != nil {
		return "", err
	}
	if limit := Plans[u.Plan].Stores; limit > 0 && count >= limit {
		return "", fail(http.StatusPaymentRequired, "store_limit_reached", "Your plan has no room for another store.")
	}
	fee, _ := v["delivery_fee"].(int64)
	var id string
	err = tx.QueryRow(ctx, `insert into stores (owner_id, name, slug, category, city, whatsapp_number, delivery_fee)
		values ($1,$2,$3,$4,$5,$6,$7) returning id::text`,
		u.ID, v["name"], v["slug"], v["category"], v["city"], v["whatsapp_number"], fee).Scan(&id)
	if isUnique(err) {
		return "", slugTaken
	}
	if err != nil {
		return "", err
	}
	return id, tx.Commit(ctx)
}

// UpdateStore returns the pictures that were replaced, so their files can be
// removed.
func (s *Shop) UpdateStore(ctx context.Context, userID, storeID string, in StoreInput) (replaced []string, err error) {
	st, err := s.Owned(ctx, userID, storeID)
	if err != nil {
		return nil, err
	}
	v, err := in.values(s, st)
	if err != nil || len(v) == 0 {
		return nil, err
	}
	var sets []string
	args := []any{st.ID}
	for column, value := range v { // column names come from values(), never from input
		args = append(args, value)
		sets = append(sets, column+" = $"+strconv.Itoa(len(args)))
	}
	_, err = s.DB.Exec(ctx, `update stores set `+strings.Join(sets, ", ")+` where id = $1`, args...)
	if isUnique(err) {
		return nil, slugTaken
	}
	if err != nil {
		return nil, err
	}
	if l, ok := v["logo_url"]; ok && l != st.LogoURL {
		replaced = append(replaced, st.LogoURL)
	}
	if t, ok := v["theme"].(Theme); ok {
		kept := t.pictures()
		for _, old := range st.Theme.pictures() {
			if !slices.Contains(kept, old) {
				replaced = append(replaced, old)
			}
		}
	}
	return replaced, nil
}

func (s *Shop) DeleteStore(ctx context.Context, userID, storeID string) error {
	st, err := s.Owned(ctx, userID, storeID)
	if err != nil {
		return err
	}
	_, err = s.DB.Exec(ctx, `delete from stores where id = $1`, st.ID)
	return err
}

func (s *Shop) SlugFree(ctx context.Context, slug string) (bool, error) {
	var taken bool
	err := s.DB.QueryRow(ctx, `select exists (select 1 from stores where slug = $1)`, slug).Scan(&taken)
	return !taken, err
}
