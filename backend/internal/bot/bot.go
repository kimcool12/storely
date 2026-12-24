// Package bot is the shopping conversation.
package bot

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"regexp"
	"strconv"
	"strings"
	"time"

	"storely/internal/shop"
	"storely/internal/storage"
	wa "storely/internal/whatsapp"
)

const (
	maxQty         = 99
	maxCartLines   = 20
	maxOrdersHour  = 5
	productsAtOnce = 9 // a list holds 10 rows; one is kept for "More"
)

type Bot struct {
	Shop   *shop.Shop
	Out    wa.Sender
	WebURL string
	// Where sellers' photos go, and how to download them. Both may be nil.
	Pictures *storage.Store
	Media    func(ctx context.Context, id string) ([]byte, error)
}

type session struct {
	Store   string      `json:"store,omitempty"`
	Cart    []shop.Item `json:"cart,omitempty"`
	Step    string      `json:"step,omitempty"` // which free-text answer we await
	Name    string      `json:"name,omitempty"`
	Address string      `json:"address,omitempty"`
	Payment string      `json:"payment,omitempty"`
	Ref     string      `json:"ref,omitempty"` // order being reviewed
	Rating  int         `json:"rating,omitempty"`

	seller
}

// chat is one incoming message being answered.
type chat struct {
	*Bot
	ctx   context.Context
	to    string
	s     *session
	store *shop.Store
	shelf []shop.Product
}

func (c *chat) send(m wa.Message) error { return c.Out.Send(c.ctx, c.to, m) }
func (c *chat) say(text string) error   { return c.send(wa.Message{Text: text}) }
func button(id, title string) wa.Option { return wa.Option{ID: id, Title: title} }

var (
	linkRe = regexp.MustCompile(`(?i)/store/([a-z0-9-]{3,40})`)
	shopRe = regexp.MustCompile(`(?i)^\s*shop\s+([a-z0-9-]{3,40})\s*$`)
	slugRe = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)+$`)
)

// localPhone turns 2348030000000 into 08030000000, as buyers write it.
func localPhone(waID string) string {
	if strings.HasPrefix(waID, "234") {
		return "0" + waID[3:]
	}
	return "+" + waID
}

// Handle answers one message and saves where the conversation got to.
func (b *Bot) Handle(ctx context.Context, in wa.Incoming) error {
	c := &chat{Bot: b, ctx: ctx, to: in.From, s: &session{}}
	if err := b.Shop.LoadSession(ctx, in.From, c.s); err != nil {
		return err
	}
	if err := c.route(in); err != nil {
		if sendErr := c.say("Sorry, something went wrong. Please try again."); sendErr != nil {
			slog.Warn("could not report the error to the user", "err", sendErr)
		}
		return err
	}
	return b.Shop.SaveSession(ctx, in.From, c.s)
}

func (c *chat) route(in wa.Incoming) error {
	text := strings.TrimSpace(in.Text)
	lower := strings.ToLower(text)

	if done, err := c.sellerMessage(in, text, lower); done {
		return err
	}
	if in.Choice == "" {
		if m := shopRe.FindStringSubmatch(text); m != nil {
			return c.open(strings.ToLower(m[1]))
		}
		if m := linkRe.FindStringSubmatch(text); m != nil {
			return c.open(strings.ToLower(m[1]))
		}
		switch lower {
		case "hi", "hello", "hey", "menu", "start", "help":
			c.s.Step = ""
			return c.home()
		case "cart":
			c.s.Step = ""
			return c.cart()
		case "orders", "my orders", "track":
			c.s.Step = ""
			return c.orders()
		case "cancel", "stop":
			c.s.Step = ""
			return c.say("Okay, cancelled. Send *menu* whenever you’re ready.")
		}
		if c.s.Step != "" {
			return c.answer(text)
		}
		if slugRe.MatchString(lower) {
			return c.open(lower)
		}
		return c.home()
	}

	c.s.Step = ""
	action, arg, _ := strings.Cut(in.Choice, ":")
	switch action {
	case "s":
		return c.sellerChoice(arg)
	case "browse":
		offset, _ := strconv.Atoi(arg)
		return c.browse(offset)
	case "product":
		return c.product(arg)
	case "add":
		return c.add(arg)
	case "cart":
		return c.cart()
	case "clear":
		c.s.Cart = nil
		return c.send(wa.Message{Text: "Cart emptied.", Buttons: []wa.Option{button("browse", "See products")}})
	case "checkout":
		return c.checkout()
	case "pay":
		return c.pay(arg)
	case "place":
		return c.place()
	case "orders":
		return c.orders()
	case "received":
		return c.received(arg)
	case "rate":
		return c.rate(arg)
	}
	return c.home()
}

// refuse passes a rule the person broke back to them; anything else is a fault.
func (c *chat) refuse(err error) error {
	var known *shop.Error
	if errors.As(err, &known) {
		return c.say(known.Message)
	}
	return err
}

// load fetches the current store. It reports false after telling the user why not.
func (c *chat) load() (bool, error) {
	if c.s.Store == "" {
		return false, c.say("Which store would you like? Send its link, or its name as written in the link (for example *adas-fashion-hub*).")
	}
	s, err := c.Shop.Public(c.ctx, c.s.Store)
	if errors.Is(err, shop.ErrNotFound) {
		c.s.Store, c.s.Cart = "", nil
		return false, c.say("I couldn’t find that store. Check the link and send it again.")
	}
	if err != nil {
		return false, err
	}
	if !s.Active {
		return false, c.say(s.Name + " isn’t taking orders right now.")
	}
	if c.shelf, err = c.Shop.Shelf(c.ctx, s); err != nil {
		return false, err
	}
	c.store = s
	return true, nil
}

func (c *chat) open(slug string) error {
	c.s.Selling = false
	if strings.HasPrefix(c.s.Step, sellerSteps) {
		c.s.Step = ""
	}
	if slug != c.s.Store {
		c.s.Store, c.s.Cart, c.s.Step = slug, nil, ""
	}
	return c.home()
}

func (c *chat) home() error {
	ok, err := c.load()
	if !ok {
		return err
	}
	greeting := c.store.Greeting
	if greeting == "" {
		greeting = "Welcome! What would you like today?"
	}
	badge := ""
	if c.store.Verified {
		badge = " ✅ Verified seller"
	}
	return c.send(wa.Message{
		ImageURL: c.image(c.store.LogoURL),
		Text: fmt.Sprintf("*%s*%s\n%s\n\nWebsite: %s/store/%s",
			c.store.Name, badge, greeting, c.WebURL, c.store.Slug),
		Buttons: []wa.Option{button("browse", "See products"), button("cart", "My cart"), button("orders", "My orders")},
	})
}

func (c *chat) browse(offset int) error {
	ok, err := c.load()
	if !ok {
		return err
	}
	var available []shop.Product
	for _, p := range c.shelf {
		if p.Available {
			available = append(available, p)
		}
	}
	if len(available) == 0 {
		return c.say("No products are available right now. Please check back later.")
	}
	if offset < 0 || offset >= len(available) {
		offset = 0
	}
	end := min(offset+productsAtOnce, len(available))
	if len(available) == end+1 && offset == 0 && end == productsAtOnce {
		end++ // exactly 10 products fit without a "More" row
	}
	var rows []wa.Option
	for _, p := range available[offset:end] {
		rows = append(rows, wa.Option{ID: "product:" + strconv.FormatInt(p.ID, 10), Title: p.Name,
			Description: shop.Naira(p.Price) + " · " + p.Name})
	}
	if end < len(available) {
		rows = append(rows, wa.Option{ID: "browse:" + strconv.Itoa(end), Title: "More products"})
	}
	return c.send(wa.Message{Text: "Pick a product from " + c.store.Name + ".", ListName: "View products", Rows: rows})
}

// image gives WhatsApp a full https address; it cannot fetch anything else.
func (c *chat) image(path string) string {
	if path == "" || !strings.HasPrefix(c.WebURL, "https://") {
		return ""
	}
	return c.WebURL + path
}

func (c *chat) find(id string) *shop.Product {
	for i := range c.shelf {
		if p := &c.shelf[i]; strconv.FormatInt(p.ID, 10) == id && p.Available {
			return p
		}
	}
	return nil
}

func (c *chat) product(id string) error {
	ok, err := c.load()
	if !ok {
		return err
	}
	p := c.find(id)
	if p == nil {
		return c.browse(0)
	}
	return c.send(wa.Message{
		ImageURL: c.image(p.ImageURL),
		Text:     strings.TrimSpace(fmt.Sprintf("*%s*\n%s\n%s", p.Name, shop.Naira(p.Price), p.Description)),
		Buttons:  []wa.Option{button("add:"+id, "Add to cart"), button("browse", "Other products"), button("cart", "My cart")},
	})
}

func (c *chat) add(id string) error {
	ok, err := c.load()
	if !ok {
		return err
	}
	p := c.find(id)
	if p == nil {
		return c.browse(0)
	}
	qty := 0
	for i := range c.s.Cart {
		if c.s.Cart[i].ProductID == p.ID {
			c.s.Cart[i].Qty = min(c.s.Cart[i].Qty+1, maxQty)
			qty = c.s.Cart[i].Qty
		}
	}
	if qty == 0 {
		if len(c.s.Cart) >= maxCartLines {
			return c.say("Your cart is full. Send *cart* to check out.")
		}
		c.s.Cart = append(c.s.Cart, shop.Item{ProductID: p.ID, Qty: 1})
		qty = 1
	}
	return c.send(wa.Message{
		Text:    fmt.Sprintf("Added. You have %d × %s.", qty, p.Name),
		Buttons: []wa.Option{button("add:"+id, "Add one more"), button("browse", "Keep shopping"), button("cart", "View cart")},
	})
}

// summary drops products that are gone and prices the rest from today's list.
func (c *chat) summary() (lines string, total int64) {
	kept := c.s.Cart[:0]
	for _, item := range c.s.Cart {
		if p := c.find(strconv.FormatInt(item.ProductID, 10)); p != nil {
			kept = append(kept, item)
			cost := p.Price * int64(item.Qty)
			total += cost
			lines += fmt.Sprintf("%d × %s: %s\n", item.Qty, p.Name, shop.Naira(cost))
		}
	}
	c.s.Cart = kept
	if len(kept) > 0 {
		lines += fmt.Sprintf("Delivery: %s\n*Total: %s*", shop.Naira(c.store.DeliveryFee), shop.Naira(total+c.store.DeliveryFee))
		total += c.store.DeliveryFee
	}
	return lines, total
}

func (c *chat) emptyCart() error {
	return c.send(wa.Message{Text: "Your cart is empty.", Buttons: []wa.Option{button("browse", "See products")}})
}

func (c *chat) cart() error {
	ok, err := c.load()
	if !ok {
		return err
	}
	lines, _ := c.summary()
	if lines == "" {
		return c.emptyCart()
	}
	return c.send(wa.Message{
		Text:    "Your cart\n\n" + lines,
		Buttons: []wa.Option{button("checkout", "Checkout"), button("browse", "Add more"), button("clear", "Empty cart")},
	})
}

func (c *chat) checkout() error {
	if len(c.s.Cart) == 0 {
		return c.emptyCart()
	}
	c.s.Step = "name"
	return c.say("What’s your full name?")
}

// answer handles typed replies during checkout and reviews.
func (c *chat) answer(text string) error {
	if text == "" {
		return c.say("Please type your answer as a message.")
	}
	switch c.s.Step {
	case "name":
		c.s.Name, c.s.Step = wa.Cut(text, 80), "address"
		return c.say("Where should it be delivered? (street, area, city)")
	case "address":
		c.s.Address, c.s.Step = wa.Cut(text, 300), ""
		return c.send(wa.Message{Text: "How will you pay?",
			Buttons: []wa.Option{button("pay:delivery", "Pay on delivery"), button("pay:transfer", "Bank transfer")}})
	case "review":
		if strings.EqualFold(text, "skip") {
			text = ""
		}
		c.s.Step = ""
		if err := c.Shop.SubmitReview(c.ctx, c.s.Ref, c.s.Rating, text, ""); err != nil {
			return c.refuse(err)
		}
		return c.say("Thank you! Your verified review is live.")
	}
	c.s.Step = ""
	return c.home()
}

func (c *chat) pay(method string) error {
	if (method != "delivery" && method != "transfer") || c.s.Name == "" || c.s.Address == "" {
		return c.cart()
	}
	ok, err := c.load()
	if !ok {
		return err
	}
	lines, _ := c.summary()
	if lines == "" {
		return c.emptyCart()
	}
	c.s.Payment = method
	title := map[string]string{"delivery": "Pay on delivery", "transfer": "Bank transfer"}[method]
	return c.send(wa.Message{
		Text: fmt.Sprintf("Please check your order\n\n%s\n\nName: %s\nPhone: %s\nAddress: %s\nPayment: %s",
			lines, c.s.Name, localPhone(c.to), c.s.Address, title),
		Buttons: []wa.Option{button("place", "Place order"), button("cart", "Change")},
	})
}

func (c *chat) place() error {
	if c.s.Payment == "" || len(c.s.Cart) == 0 {
		return c.cart()
	}
	ok, err := c.load()
	if !ok {
		return err
	}
	lines, _ := c.summary()
	if lines == "" {
		return c.emptyCart()
	}
	recent, err := c.Shop.OrdersSince(c.ctx, c.to, time.Now().Add(-time.Hour))
	if err != nil {
		return err
	}
	if recent >= maxOrdersHour {
		return c.say("You’ve placed several orders in the last hour. Please try again later.")
	}

	number, ref, err := c.Shop.PlaceOrder(c.ctx, shop.NewOrder{
		Slug: c.store.Slug, Name: c.s.Name, Phone: localPhone(c.to),
		Address: c.s.Address, Payment: c.s.Payment, Items: c.s.Cart,
	})
	if err != nil {
		return c.refuse(err)
	}
	c.s.Cart, c.s.Payment = nil, ""
	if err := c.Shop.RememberOrder(c.ctx, ref, c.to); err != nil {
		slog.Error("order placed but not linked to buyer", "order", number, "err", err)
	}

	// the buyer's tracking link is deliberately NOT in the text for the seller
	forSeller := fmt.Sprintf("Hello %s! I placed Order #%d on Storely.\n\n%s\n\nName: %s\nAddress: %s",
		c.store.Name, number, strings.ReplaceAll(lines, "*", ""), c.s.Name, c.s.Address)
	return c.send(wa.Message{
		Text: fmt.Sprintf("✅ Order #%d placed.\n\n1. Tell the seller:\n%s\n\n2. Track it (keep this private):\n%s/order/%s",
			number, wa.ShareLink(c.store.WhatsApp, forSeller), c.WebURL, ref),
		Buttons: []wa.Option{button("orders", "My orders")},
	})
}

// orders shows the newest orders and asks about any delivered one.
func (c *chat) orders() error {
	refs, err := c.Shop.OrderRefs(c.ctx, c.to, 5)
	if err != nil {
		return err
	}
	text, confirm, confirmNumber := "", "", int64(0)
	for _, ref := range refs {
		o, err := c.Shop.Order(c.ctx, ref)
		if errors.Is(err, shop.ErrNotFound) {
			continue
		}
		if err != nil {
			return err
		}
		text += fmt.Sprintf("#%d · %s · %s · %s\n", o.Number, o.Store.Name, shop.Naira(o.Total), o.Status)
		if confirm == "" && o.Status == "delivered" && o.Review == nil {
			confirm, confirmNumber = ref, o.Number
		}
	}
	if text == "" {
		return c.say("You have no orders yet. Send a store link to start shopping.")
	}
	m := wa.Message{Text: "Your orders\n\n" + text}
	if confirm != "" {
		m.Text += fmt.Sprintf("\nDid order #%d arrive?", confirmNumber)
		m.Buttons = []wa.Option{button("received:"+confirm, "Yes, I received it")}
	}
	return c.send(m)
}

// owns stops anyone acting on an order another number placed.
func (c *chat) owns(ref string) (bool, error) {
	refs, err := c.Shop.OrderRefs(c.ctx, c.to, 50)
	for _, r := range refs {
		if r == ref {
			return true, nil
		}
	}
	return false, err
}

func (c *chat) received(ref string) error {
	ok, err := c.owns(ref)
	if err != nil || !ok {
		return err
	}
	o, err := c.Shop.Order(c.ctx, ref)
	if err != nil {
		return err
	}
	if o.Review != nil {
		return c.say("You already reviewed this order.")
	}
	if o.ConfirmedAt == nil {
		if err := c.Shop.ConfirmDelivery(c.ctx, ref); err != nil {
			return c.refuse(err)
		}
	}
	c.s.Ref = ref
	labels := []string{"Excellent", "Great", "Good", "Fair", "Poor"}
	var rows []wa.Option
	for i, label := range labels {
		stars := 5 - i
		rows = append(rows, wa.Option{ID: fmt.Sprintf("rate:%d", stars), Title: strings.Repeat("⭐", stars) + " " + label})
	}
	return c.send(wa.Message{Text: "Thanks for confirming. How was it?", ListName: "Rate", Rows: rows})
}

func (c *chat) rate(arg string) error {
	n, err := strconv.Atoi(arg)
	if err != nil || n < 1 || n > 5 || c.s.Ref == "" {
		return c.orders()
	}
	c.s.Rating, c.s.Step = n, "review"
	return c.say("Add a few words about your order, or send *skip*.")
}
