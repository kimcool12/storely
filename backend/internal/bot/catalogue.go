package bot

// Products and stores, managed from the chat.

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"storely/internal/shop"
	wa "storely/internal/whatsapp"
)

// draft is a store being created, one answer at a time.
type draft struct {
	Name, Slug, Category, City string
	Fee                        int64
}

var (
	// "Blue shirt, 5,000", "Blue shirt ₦5000" or "Blue shirt 5k"
	captionRe = regexp.MustCompile(`(?i)^(.*?\S)(?:\s*[,:|@=]\s*|\s+-\s+|\s+)(?:₦|ngn\s*|n)?(\d{1,3}(?:,\d{3})+|\d+)\s*(k)?$`)
	priceRe   = regexp.MustCompile(`(?i)^(?:₦|ngn\s*|n)?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*(k)?$`)
	notSlug   = regexp.MustCompile(`[^a-z0-9]+`)
)

func naira(digits, thousands string) int64 {
	n, _ := strconv.ParseInt(strings.ReplaceAll(digits, ",", ""), 10, 64)
	if thousands != "" {
		n *= 1000
	}
	return n
}

// parsePrice reads a price on its own; -1 means it is not one.
func parsePrice(text string) int64 {
	m := priceRe.FindStringSubmatch(strings.TrimSpace(text))
	if m == nil {
		return -1
	}
	return naira(m[1], m[2])
}

// parseCaption reads "Name, price", with any further lines as the description.
func parseCaption(text string) (name string, price int64, description string, ok bool) {
	first, rest, _ := strings.Cut(strings.TrimSpace(text), "\n")
	m := captionRe.FindStringSubmatch(strings.TrimSpace(first))
	if m == nil {
		return "", 0, "", false
	}
	return strings.TrimRight(m[1], " ,:-|"), naira(m[2], m[3]), strings.TrimSpace(rest), true
}

func (c *chat) picture(path string) string {
	if strings.HasPrefix(path, "https://") {
		return path // already on a CDN
	}
	return c.image(path)
}

// upload saves a photo the seller sent into one of their stores.
func (c *chat) upload(storeID, mediaID string) (string, error) {
	if c.Media == nil || c.Pictures == nil {
		return "", shop.Bad("Photos can’t be received right now.")
	}
	data, err := c.Media(c.ctx, mediaID)
	if err != nil {
		return "", fmt.Errorf("downloading a photo: %w", err)
	}
	kind := http.DetectContentType(data)
	if kind != "image/jpeg" && kind != "image/png" {
		return "", shop.Bad("Please send a JPEG or PNG photo.")
	}
	return c.Pictures.Put(c.ctx, storeID, kind, data)
}

func (c *chat) discard(url string) {
	if url != "" && c.Pictures != nil {
		c.Pictures.Delete(context.WithoutCancel(c.ctx), url)
	}
}

// target is the store new products go into. It reports false after asking.
func (c *chat) target(u *shop.User) (*shop.Store, bool, error) {
	stores, err := c.Shop.MyStores(c.ctx, u.ID)
	if err != nil {
		return nil, false, err
	}
	if len(stores) == 0 {
		return nil, false, c.send(wa.Message{Text: "Create a store first.",
			Buttons: []wa.Option{button("s:newstore", "Create my store")}})
	}
	for i := range stores {
		if stores[i].ID == c.s.Shop || len(stores) == 1 {
			c.s.Shop = stores[i].ID
			return &stores[i], true, nil
		}
	}
	var rows []wa.Option
	for _, s := range stores[:min(len(stores), 10)] {
		rows = append(rows, wa.Option{ID: "s:into:" + s.ID, Title: s.Name})
	}
	return nil, false, c.send(wa.Message{Text: "Which store are these for? Pick one, then send your photos.",
		ListName: "Choose store", Rows: rows})
}

func (c *chat) pickShop(u *shop.User, id string) error {
	if _, err := c.Shop.Owned(c.ctx, u.ID, id); err != nil {
		return c.refuse(err)
	}
	c.s.Shop = id
	return c.addProducts(u)
}

func (c *chat) addProducts(u *shop.User) error {
	st, ok, err := c.target(u)
	if !ok {
		return err
	}
	return c.ask("add", "Adding to *"+st.Name+"*.\n\nSend a photo with *Name, price* as its caption, for example *Blue shirt, 5000*. Send as many as you like; a second line in the caption becomes the description.\n\nNo photo? Just type the name and price. Send *done* when finished.")
}

// photo is a picture from a linked seller: a new product, or a replacement for
// the photo or logo they are changing.
func (c *chat) photo(u *shop.User, mediaID, caption string) error {
	switch c.s.Step {
	case "s:product:photo":
		return c.newProductPhoto(u, mediaID)
	case "s:store:logo":
		return c.newLogo(u, mediaID)
	}
	st, ok, err := c.target(u)
	if !ok {
		return err
	}
	c.s.Selling, c.s.Step = true, "s:add"
	url, err := c.upload(st.ID, mediaID)
	if err != nil {
		return c.refuse(err)
	}
	name, price, description, ok := parseCaption(caption)
	if !ok {
		c.discard(c.s.Photo)
		c.s.Photo = url
		return c.say("Got the photo. What’s it called and how much? For example *Blue shirt, 5000*.")
	}
	return c.create(u, st, name, price, description, url)
}

func (c *chat) typedProduct(u *shop.User, text string) error {
	name, price, description, ok := parseCaption(text)
	if !ok {
		return c.say("Send the name then the price, like *Blue shirt, 5000*. Or *done* to finish.")
	}
	st, ok, err := c.target(u)
	if !ok {
		return err
	}
	photo := c.s.Photo
	c.s.Photo = ""
	return c.create(u, st, name, price, description, photo)
}

func (c *chat) create(u *shop.User, st *shop.Store, name string, price int64, description, photo string) error {
	in := shop.ProductInput{StoreID: st.ID, Name: &name, Price: &price, Description: &description, ImageURL: &photo}
	id, err := c.Shop.CreateProduct(c.ctx, u, in)
	if err != nil {
		c.discard(photo)
		var known *shop.Error
		if errors.As(err, &known) && known.Code == "product_limit_reached" {
			c.s.Step = ""
			return c.done(known.Message + " Upgrade for unlimited products:\n" + c.WebURL + "/dashboard/billing")
		}
		return c.refuse(err)
	}
	return c.send(wa.Message{
		Text:    fmt.Sprintf("✅ Added *%s* at %s. Send the next one, or *done*.", name, shop.Naira(price)),
		Buttons: []wa.Option{button(fmt.Sprintf("s:item:%d", id), "View it"), button("s:menu", "Done")},
	})
}

func (c *chat) myProducts(u *shop.User, offset int) error {
	list, err := c.Shop.MyProducts(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(list) == 0 {
		return c.send(wa.Message{Text: "You have no products yet.", Buttons: []wa.Option{button("s:add", "Add products")}})
	}
	if offset < 0 || offset >= len(list) {
		offset = 0
	}
	end := min(offset+productsAtOnce, len(list))
	var rows []wa.Option
	for _, p := range list[offset:end] {
		status := "In stock"
		if !p.Available {
			status = "Out of stock"
		}
		rows = append(rows, wa.Option{ID: fmt.Sprintf("s:item:%d", p.ID), Title: p.Name,
			Description: shop.Naira(p.Price) + " · " + status})
	}
	if end < len(list) {
		rows = append(rows, wa.Option{ID: fmt.Sprintf("s:products:%d", end), Title: "More products"})
	}
	return c.send(wa.Message{Text: fmt.Sprintf("You have %d products.", len(list)), ListName: "View products", Rows: rows})
}

func (c *chat) myProduct(u *shop.User, id int64) error {
	p, err := c.Shop.MyProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	status, toggle := "In stock", "Mark sold out"
	if !p.Available {
		status, toggle = "Out of stock", "Mark in stock"
	}
	return c.send(wa.Message{
		ImageURL: c.picture(p.ImageURL),
		Text:     strings.TrimSpace(fmt.Sprintf("*%s*\n%s · %s\n%s", p.Name, shop.Naira(p.Price), status, p.Description)),
		Buttons: []wa.Option{button(fmt.Sprintf("s:edit:%d", id), "Edit"),
			button(fmt.Sprintf("s:toggle:%d", id), toggle), button(fmt.Sprintf("s:delete:%d", id), "Delete")},
	})
}

func (c *chat) editProduct(u *shop.User, id int64) error {
	p, err := c.Shop.MyProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	c.s.ID = strconv.FormatInt(id, 10)
	return c.send(wa.Message{Text: "What should change on " + p.Name + "?", ListName: "Choose", Rows: []wa.Option{
		{ID: "s:field:price", Title: "Price"}, {ID: "s:field:name", Title: "Name"},
		{ID: "s:field:description", Title: "Description"}, {ID: "s:field:photo", Title: "Photo"},
	}})
}

func (c *chat) askProductField(u *shop.User, field string) error {
	questions := map[string]string{
		"price": "Send the new price, like *5000*.", "name": "Send the new name.",
		"description": "Send the new description.", "photo": "Send the new photo.",
	}
	if questions[field] == "" || c.s.ID == "" {
		return c.myProducts(u, 0)
	}
	return c.ask("product:"+field, questions[field])
}

func (c *chat) update(u *shop.User, in shop.ProductInput) error {
	id, _ := strconv.ParseInt(c.s.ID, 10, 64)
	old, err := c.Shop.UpdateProduct(c.ctx, u.ID, id, in)
	if err != nil {
		if in.ImageURL != nil {
			c.discard(*in.ImageURL)
		}
		return c.refuse(err)
	}
	c.discard(old)
	c.s.Step = ""
	return c.myProduct(u, id)
}

func (c *chat) setProductField(u *shop.User, field, text string) error {
	in := shop.ProductInput{}
	switch field {
	case "price":
		price := parsePrice(text)
		if price < 0 {
			return c.say("Send just the price, like *5000*.")
		}
		in.Price = &price
	case "name":
		in.Name = &text
	case "description":
		in.Description = &text
	default:
		return c.say("Please send a photo, or *cancel*.")
	}
	return c.update(u, in)
}

func (c *chat) newProductPhoto(u *shop.User, mediaID string) error {
	id, _ := strconv.ParseInt(c.s.ID, 10, 64)
	p, err := c.Shop.MyProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	url, err := c.upload(p.StoreID, mediaID)
	if err != nil {
		return c.refuse(err)
	}
	return c.update(u, shop.ProductInput{ImageURL: &url})
}

func (c *chat) toggle(u *shop.User, id int64) error {
	p, err := c.Shop.MyProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	available := !p.Available
	c.s.ID = strconv.FormatInt(id, 10)
	return c.update(u, shop.ProductInput{Available: &available})
}

func (c *chat) confirmDelete(u *shop.User, id int64) error {
	p, err := c.Shop.MyProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	return c.send(wa.Message{Text: "Delete " + p.Name + " for good?",
		Buttons: []wa.Option{button(fmt.Sprintf("s:deleted:%d", id), "Yes, delete"), button(fmt.Sprintf("s:item:%d", id), "Keep it")}})
}

func (c *chat) deleteProduct(u *shop.User, id int64) error {
	image, err := c.Shop.DeleteProduct(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	c.discard(image)
	return c.done("Deleted.")
}

// ---- stores ----

func (c *chat) myStores(u *shop.User) error {
	stores, err := c.Shop.MyStores(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(stores) == 0 {
		return c.newStore(u)
	}
	var rows []wa.Option
	for _, s := range stores[:min(len(stores), 9)] {
		about := "/store/" + s.Slug
		switch {
		case s.Suspended:
			about = "Suspended by Storely"
		case !s.Active:
			about = "Paused: renew your plan"
		}
		rows = append(rows, wa.Option{ID: "s:store:" + s.ID, Title: s.Name, Description: about})
	}
	rows = append(rows, wa.Option{ID: "s:newstore", Title: "Create a new store"})
	return c.send(wa.Message{Text: "Your stores.", ListName: "Choose", Rows: rows})
}

func (c *chat) newStore(u *shop.User) error {
	stores, err := c.Shop.MyStores(c.ctx, u.ID)
	if err != nil {
		return err
	}
	// say so before asking five questions
	if limit := shop.Plans[u.Plan].Stores; limit > 0 && len(stores) >= limit {
		return c.done("Your plan has no room for another store. Upgrade here:\n" + c.WebURL + "/dashboard/billing")
	}
	c.s.Draft = draft{}
	return c.ask("new:name", "Let’s create your store. What’s its name?")
}

func slugify(name string) string {
	s := strings.Trim(notSlug.ReplaceAllString(strings.ToLower(name), "-"), "-")
	return strings.Trim(s[:min(len(s), 40)], "-")
}

// free checks a link and explains what is wrong with it.
func (c *chat) free(slug string) (bool, error) {
	if len(slug) < 3 || len(slug) > 40 || slugify(slug) != slug {
		return false, c.say("A link uses 3 to 40 letters, numbers or hyphens. Send another.")
	}
	ok, err := c.Shop.SlugFree(c.ctx, slug)
	if err != nil || ok {
		return ok, err
	}
	return false, c.say("That link is taken. Send another.")
}

func (c *chat) newStoreAnswer(u *shop.User, field, text string) error {
	d := &c.s.Draft
	switch field {
	case "name":
		d.Name = wa.Cut(text, 80)
		suggestion := slugify(d.Name)
		if len(suggestion) >= 3 {
			free, err := c.Shop.SlugFree(c.ctx, suggestion)
			if err != nil {
				return err
			}
			if free {
				d.Slug = suggestion
				return c.ask("new:slug", "Your link will be "+c.WebURL+"/store/"+suggestion+"\n\nSend *ok* to keep it, or type the one you want.")
			}
		}
		return c.ask("new:slug", "Choose the end of your store link, for example *adas-fashion*.")
	case "slug":
		if !strings.EqualFold(text, "ok") || d.Slug == "" {
			slug := strings.ToLower(text)
			ok, err := c.free(slug)
			if !ok {
				return err
			}
			d.Slug = slug
		}
		c.s.Step = ""
		return c.askCategory("What do you sell?")
	case "city":
		d.City = wa.Cut(text, 80)
		return c.ask("new:fee", "How much is delivery, in naira? Send *0* if it’s free.")
	case "fee":
		fee := parsePrice(text)
		if fee < 0 {
			return c.say("Send just the amount, like *1500*.")
		}
		d.Fee = fee
		number := "+" + c.to
		id, err := c.Shop.CreateStore(c.ctx, u, shop.StoreInput{Name: &d.Name, Slug: &d.Slug, Category: &d.Category,
			City: &d.City, WhatsApp: &number, DeliveryFee: &d.Fee})
		if err != nil {
			return c.refuse(err)
		}
		link := c.WebURL + "/store/" + d.Slug
		name := d.Name
		c.s.Shop, c.s.Step, c.s.Draft = id, "", draft{}
		return c.send(wa.Message{
			Text:    fmt.Sprintf("🎉 *%s* is live:\n%s\n\nOrders go to this WhatsApp number. Now add your products.", name, link),
			Buttons: []wa.Option{button("s:add", "Add products"), button("s:menu", "Shop menu")},
		})
	}
	return c.sellerHome()
}

func (c *chat) askCategory(question string) error {
	var rows []wa.Option
	for _, name := range shop.Categories {
		rows = append(rows, wa.Option{ID: "s:category:" + name, Title: name})
	}
	return c.send(wa.Message{Text: question, ListName: "Choose", Rows: rows})
}

// category is tapped either while creating a store or while changing one.
func (c *chat) category(u *shop.User, name string) error {
	if c.s.ID != "" && c.s.Draft.Slug == "" {
		return c.changeStore(u, shop.StoreInput{Category: &name})
	}
	if c.s.Draft.Slug == "" {
		return c.newStore(u)
	}
	c.s.Draft.Category = name
	return c.ask("new:city", "Which city are you in?")
}

func (c *chat) storeMenu(u *shop.User, id string) error {
	st, err := c.Shop.Owned(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	c.s.ID, c.s.Shop, c.s.Draft = id, id, draft{}
	return c.send(wa.Message{
		Text: fmt.Sprintf("*%s*\n%s/store/%s\n%s · %s\nDelivery: %s\nOrders go to +%s", st.Name, c.WebURL, st.Slug,
			st.Category, st.City, shop.Naira(st.DeliveryFee), st.WhatsApp),
		ListName: "Change",
		Rows: []wa.Option{
			{ID: "s:set:name", Title: "Store name"}, {ID: "s:set:slug", Title: "Store link"},
			{ID: "s:set:category", Title: "Category"}, {ID: "s:set:city", Title: "City"},
			{ID: "s:set:fee", Title: "Delivery fee"}, {ID: "s:set:number", Title: "Order number"},
			{ID: "s:set:logo", Title: "Logo", Description: "Paid plans"},
			{ID: "s:set:color", Title: "Brand colour", Description: "Paid plans"},
			{ID: "s:set:greeting", Title: "Greeting", Description: "Paid plans"},
			{ID: "s:drop:" + st.ID, Title: "Delete this store"},
		},
	})
}

func (c *chat) askStoreField(u *shop.User, field string) error {
	st, err := c.Shop.Owned(c.ctx, u.ID, c.s.ID)
	if err != nil {
		return c.myStores(u)
	}
	switch field {
	case "logo", "color", "greeting":
		if !st.Paid {
			return c.done("Your logo, colour and greeting need the Pro or Business plan:\n" + c.WebURL + "/dashboard/billing")
		}
	case "category":
		c.s.Step = ""
		return c.askCategory("Pick a category.")
	}
	questions := map[string]string{
		"name": "Send the new store name.", "slug": "Send the new link ending. Old links will stop working.",
		"city": "Send the city.", "fee": "Send the delivery fee, like *1500*.",
		"number": "Send the WhatsApp number that should get orders.",
		"logo":   "Send your logo as a photo.", "color": "Send a colour code, like *#0b7a4b*.",
		"greeting": "Send the greeting buyers will see.",
	}
	if questions[field] == "" {
		return c.storeMenu(u, c.s.ID)
	}
	return c.ask("store:"+field, questions[field])
}

func (c *chat) changeStore(u *shop.User, in shop.StoreInput) error {
	old, err := c.Shop.UpdateStore(c.ctx, u.ID, c.s.ID, in)
	if err != nil {
		if in.LogoURL != nil {
			c.discard(*in.LogoURL)
		}
		return c.refuse(err)
	}
	for _, picture := range old {
		c.discard(picture)
	}
	c.s.Step = ""
	return c.storeMenu(u, c.s.ID)
}

func (c *chat) setStoreField(u *shop.User, field, text string) error {
	in := shop.StoreInput{}
	switch field {
	case "name":
		in.Name = &text
	case "slug":
		slug := strings.ToLower(text)
		in.Slug = &slug
	case "city":
		in.City = &text
	case "fee":
		fee := parsePrice(text)
		if fee < 0 {
			return c.say("Send just the amount, like *1500*.")
		}
		in.DeliveryFee = &fee
	case "number":
		in.WhatsApp = &text
	case "color":
		in.BrandColor = &text
	case "greeting":
		in.Greeting = &text
	default:
		return c.say("Please send a photo, or *cancel*.")
	}
	return c.changeStore(u, in)
}

func (c *chat) newLogo(u *shop.User, mediaID string) error {
	st, err := c.Shop.Owned(c.ctx, u.ID, c.s.ID)
	if err != nil {
		return c.refuse(err)
	}
	url, err := c.upload(st.ID, mediaID)
	if err != nil {
		return c.refuse(err)
	}
	return c.changeStore(u, shop.StoreInput{LogoURL: &url})
}

// dropStore asks for the link to be typed: a tap is too easy for this.
func (c *chat) dropStore(u *shop.User, id string) error {
	st, err := c.Shop.Owned(c.ctx, u.ID, id)
	if err != nil {
		return c.refuse(err)
	}
	c.s.ID = id
	return c.ask("drop", "This deletes *"+st.Name+"* with its products, orders and reviews. It can’t be undone.\n\nTo confirm, type *"+st.Slug+"*. Or send *cancel*.")
}

func (c *chat) storeDropped(u *shop.User, text string) error {
	st, err := c.Shop.Owned(c.ctx, u.ID, c.s.ID)
	if err != nil {
		return c.refuse(err)
	}
	c.s.Step = ""
	if !strings.EqualFold(text, st.Slug) {
		return c.done("That didn’t match, so nothing was deleted.")
	}
	if err := c.Shop.DeleteStore(c.ctx, u.ID, st.ID); err != nil {
		return c.refuse(err)
	}
	if c.Pictures != nil {
		c.Pictures.DeleteStore(context.WithoutCancel(c.ctx), st.ID)
	}
	c.s.ID, c.s.Shop = "", ""
	return c.done(st.Name + " was deleted.")
}
