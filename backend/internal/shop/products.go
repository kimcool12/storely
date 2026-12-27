package shop

import (
	"context"
	"net/http"

	"github.com/jackc/pgx/v5"
)

type Product struct {
	ID          int64  `json:"id"`
	StoreID     string `json:"store_id"`
	Name        string `json:"name"`
	Price       int64  `json:"price"`
	Category    string `json:"category"`
	Description string `json:"description"`
	ImageURL    string `json:"image_url"`
	Available   bool   `json:"available"`
	Hidden      bool   `json:"hidden"` // taken down by Storely
}

const productSelect = `select id, store_id::text, name, price, category, description, image_url, available, hidden from products `

func (s *Shop) products(ctx context.Context, where string, args ...any) ([]Product, error) {
	rows, err := s.DB.Query(ctx, productSelect+where, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Product])
}

// Shelf is what buyers see: nothing for a paused store, and no more than the plan allows.
func (s *Shop) Shelf(ctx context.Context, st *Store) ([]Product, error) {
	if !st.Active {
		return []Product{}, nil
	}
	var limit any
	if st.ProductLimit > 0 {
		limit = st.ProductLimit
	}
	list, err := s.products(ctx, `where store_id = $1 and not hidden order by created_at, id limit $2`, st.ID, limit)
	for i := range list {
		if list[i].Category == "" {
			list[i].Category = st.Category
		}
	}
	return list, err
}

func (s *Shop) MyProducts(ctx context.Context, userID string) ([]Product, error) {
	return s.products(ctx, `where store_id in (select id from stores where owner_id = $1)
		order by created_at desc, id desc`, userID)
}

func (s *Shop) MyProduct(ctx context.Context, userID string, id int64) (*Product, error) {
	list, err := s.products(ctx, `where id = $1 and store_id in (select id from stores where owner_id = $2)`, id, userID)
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, ErrNotFound
	}
	return &list[0], nil
}

type ProductInput struct {
	StoreID     string  `json:"store_id"`
	Name        *string `json:"name"`
	Price       *int64  `json:"price"`
	Category    *string `json:"category"`
	Description *string `json:"description"`
	ImageURL    *string `json:"image_url"`
	Available   *bool   `json:"available"`
}

// apply copies the sent fields onto p and checks the result.
func (in ProductInput) apply(s *Shop, p *Product) error {
	if in.Name != nil {
		p.Name = clip(*in.Name, 80)
	}
	if in.Price != nil {
		p.Price = *in.Price
	}
	if in.Category != nil {
		p.Category = clip(*in.Category, 40)
	}
	if in.Description != nil {
		p.Description = clip(*in.Description, 500)
	}
	if in.Available != nil {
		p.Available = *in.Available
	}
	if in.ImageURL != nil {
		if *in.ImageURL != "" && !s.ownsPicture(p.StoreID, *in.ImageURL) {
			return Bad("Upload the photo first.")
		}
		p.ImageURL = *in.ImageURL
	}
	if p.Name == "" || p.Price <= 0 || p.Price > 100_000_000 {
		return Bad("Give the product a name and a price.")
	}
	return nil
}

func (s *Shop) CreateProduct(ctx context.Context, u *User, in ProductInput) (int64, error) {
	st, err := s.Owned(ctx, u.ID, in.StoreID)
	if err != nil {
		return 0, err
	}
	if !st.Active {
		return 0, ErrInactive
	}
	p := Product{StoreID: st.ID, Available: true}
	if err := in.apply(s, &p); err != nil {
		return 0, err
	}
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `select 1 from users where id = $1 for update`, u.ID); err != nil {
		return 0, err
	}
	var count int
	if err := tx.QueryRow(ctx, `select count(*) from products p join stores s on s.id = p.store_id
		where s.owner_id = $1`, u.ID).Scan(&count); err != nil {
		return 0, err
	}
	if limit := Plans[u.Plan].Products; limit > 0 && count >= limit {
		return 0, fail(http.StatusPaymentRequired, "product_limit_reached", "You’ve reached your product limit.")
	}
	err = tx.QueryRow(ctx, `insert into products (store_id, name, price, category, description, image_url, available)
		values ($1,$2,$3,$4,$5,$6,$7) returning id`,
		p.StoreID, p.Name, p.Price, p.Category, p.Description, p.ImageURL, p.Available).Scan(&p.ID)
	if err != nil {
		return 0, err
	}
	return p.ID, tx.Commit(ctx)
}

// UpdateProduct returns the photo that was replaced, so its file can be removed.
func (s *Shop) UpdateProduct(ctx context.Context, userID string, id int64, in ProductInput) (oldImage string, err error) {
	p, err := s.MyProduct(ctx, userID, id)
	if err != nil {
		return "", err
	}
	before := p.ImageURL
	if err := in.apply(s, p); err != nil {
		return "", err
	}
	_, err = s.DB.Exec(ctx, `update products set name=$2, price=$3, category=$4, description=$5,
		image_url=$6, available=$7 where id = $1`,
		p.ID, p.Name, p.Price, p.Category, p.Description, p.ImageURL, p.Available)
	if before != p.ImageURL {
		oldImage = before
	}
	return oldImage, err
}

func (s *Shop) DeleteProduct(ctx context.Context, userID string, id int64) (image string, err error) {
	err = s.DB.QueryRow(ctx, `delete from products where id = $1
		and store_id in (select id from stores where owner_id = $2) returning image_url`, id, userID).Scan(&image)
	return image, notFound(err)
}
