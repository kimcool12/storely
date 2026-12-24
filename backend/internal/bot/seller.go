package bot

// Running a shop from the chat: linking the account, then orders and reviews.
// Every action goes through package shop, which checks ownership again.

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"storely/internal/shop"
	wa "storely/internal/whatsapp"
)

// seller is the part of a conversation used to run a shop.
type seller struct {
	Selling bool   `json:"selling,omitempty"` // "menu" and "orders" mean the shop's
	Shop    string `json:"shop,omitempty"`    // store new products go into

	Token string  `json:"token,omitempty"` // of the code just emailed
	Email string  `json:"email,omitempty"` // proven, waiting for a name
	Codes []int64 `json:"codes,omitempty"` // when codes were asked for

	ID    string `json:"id,omitempty"`    // store, product or review being changed
	Photo string `json:"photo,omitempty"` // uploaded, waiting for name and price
	Draft draft  `json:"draft,omitzero"`  // store being created
}

const sellerSteps = "s:"

// Notice is the message for a linked seller's phone.
func Notice(text string, order int64) wa.Message {
	m := wa.Message{Text: text, Buttons: []wa.Option{button("s:menu", "Shop menu")}}
	if order > 0 {
		id := strconv.FormatInt(order, 10)
		m.Buttons = []wa.Option{button("s:confirm:"+id, "Confirm order"), button("s:order:"+id, "See details")}
	}
	return m
}

// user is the linked account, or nil.
func (c *chat) user() (*shop.User, error) {
	u, err := c.Shop.UserByWhatsApp(c.ctx, c.to)
	if errors.Is(err, shop.ErrNotFound) {
		return nil, nil
	}
	return u, err
}

// sellerMessage handles typed messages and photos meant for the seller side. It
// reports false to let the shopping conversation have them.
func (c *chat) sellerMessage(in wa.Incoming, text, lower string) (bool, error) {
	if in.Choice != "" {
		return false, nil
	}
	switch lower {
	case "sell", "seller", "my shop", "dashboard", "manage":
		return true, c.sellerHome()
	}
	if in.Image != "" {
		u, err := c.user()
		if err != nil {
			return true, err
		}
		if u == nil {
			return true, c.say("To add products from here, send *sell* first.")
		}
		return true, c.photo(u, in.Image, text)
	}
	if linkRe.MatchString(text) || shopRe.MatchString(text) && !strings.HasPrefix(c.s.Step, sellerSteps) {
		return false, nil // they are opening a store to shop
	}

	switch lower {
	case "cancel", "stop":
		c.s.Photo, c.s.Token, c.s.Email, c.s.Draft, c.s.Selling = "", "", "", draft{}, false
		return false, nil
	}
	if c.s.Selling {
		switch lower {
		case "hi", "hello", "hey", "menu", "start", "help", "done":
			c.s.Step = ""
			return true, c.sellerHome()
		case "orders":
			c.s.Step = ""
			return true, c.sellerChoice("orders")
		case "products":
			c.s.Step = ""
			return true, c.sellerChoice("products")
		case "add":
			c.s.Step = ""
			return true, c.sellerChoice("add")
		case "stores":
			c.s.Step = ""
			return true, c.sellerChoice("stores")
		case "unlink", "logout", "log out":
			c.s.Step = ""
			return true, c.sellerChoice("unlink")
		}
	}
	if strings.HasPrefix(c.s.Step, sellerSteps) {
		return true, c.sellerAnswer(strings.TrimPrefix(c.s.Step, sellerSteps), text)
	}
	// a linked seller who is not shopping anywhere gets their own menu
	if c.s.Step == "" && c.s.Store == "" && (lower == "hi" || lower == "hello" || lower == "menu") {
		u, err := c.user()
		if err != nil || u == nil {
			return err != nil, err
		}
		return true, c.sellerHome()
	}
	return false, nil
}

func (c *chat) ask(step, question string) error {
	c.s.Step = sellerSteps + step
	return c.say(question)
}

func (c *chat) askEmail() error {
	c.s.Selling = true
	return c.ask("email", "Let’s set up your shop on WhatsApp.\n\nSend the email of your Storely account, or the email you want to use for a new one. We’ll email you a code.\n\nBy continuing you accept the terms: "+c.WebURL+"/terms")
}

func (c *chat) sellerHome() error {
	u, err := c.user()
	if err != nil {
		return err
	}
	if u == nil {
		return c.askEmail()
	}
	c.s.Selling, c.s.Step = true, ""
	stores, err := c.Shop.MyStores(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(stores) == 0 {
		return c.send(wa.Message{Text: "Welcome, " + u.FullName + ". You don’t have a store yet.",
			Buttons: []wa.Option{button("s:newstore", "Create my store")}})
	}
	d, err := c.Shop.Dashboard(c.ctx, u.ID)
	if err != nil {
		return err
	}
	fresh := 0
	for _, o := range d.Orders {
		if o.Status == "new" {
			fresh++
		}
	}
	return c.send(wa.Message{
		Text: fmt.Sprintf("*Your shop*, %s\nNew orders: %d\nDelivered: %d\n\nTip: send a product photo captioned *Name, price* to list it.",
			u.FullName, fresh, d.DeliveredTotal),
		ListName: "Open menu",
		Rows: []wa.Option{
			{ID: "s:orders", Title: "Orders", Description: fmt.Sprintf("%d waiting for you", fresh)},
			{ID: "s:add", Title: "Add products", Description: "One, or a whole catalogue"},
			{ID: "s:products", Title: "My products", Description: "Prices, stock, photos"},
			{ID: "s:stores", Title: "My stores", Description: "Edit or create a store"},
			{ID: "s:reviews", Title: "Reviews", Description: "Read and reply"},
			{ID: "s:share", Title: "Share my store", Description: "Your link"},
			{ID: "s:plan", Title: "My plan", Description: "Limits and upgrades"},
			{ID: "s:unlink", Title: "Unlink this number"},
		},
	})
}

// sellerChoice handles a tapped button or row; arg is what follows "s:".
func (c *chat) sellerChoice(arg string) error {
	action, id, _ := strings.Cut(arg, ":")
	u, err := c.user()
	if err != nil {
		return err
	}
	if u == nil {
		return c.askEmail()
	}
	c.s.Selling = true
	number, _ := strconv.ParseInt(id, 10, 64)

	switch action {
	case "orders":
		return c.shopOrders(u)
	case "order":
		return c.shopOrder(u, number)
	case "confirm":
		return c.setStatus(u, number, "confirmed")
	case "deliver":
		return c.setStatus(u, number, "delivered")
	case "products":
		offset, _ := strconv.Atoi(id)
		return c.myProducts(u, offset)
	case "item":
		return c.myProduct(u, number)
	case "edit":
		return c.editProduct(u, number)
	case "field":
		return c.askProductField(u, id)
	case "toggle":
		return c.toggle(u, number)
	case "delete":
		return c.confirmDelete(u, number)
	case "deleted":
		return c.deleteProduct(u, number)
	case "add":
		return c.addProducts(u)
	case "into":
		return c.pickShop(u, id)
	case "stores":
		return c.myStores(u)
	case "newstore":
		return c.newStore(u)
	case "category":
		return c.category(u, id)
	case "store":
		return c.storeMenu(u, id)
	case "set":
		return c.askStoreField(u, id)
	case "drop":
		return c.dropStore(u, id)
	case "reviews":
		return c.shopReviews(u)
	case "review":
		return c.shopReview(u, number)
	case "reply":
		c.s.ID = id
		return c.ask("reply", "Type your reply. Buyers will see it under the review.")
	case "share":
		return c.share(u)
	case "plan":
		return c.plan(u)
	case "unlink":
		return c.send(wa.Message{Text: "Remove your Storely account from this WhatsApp number?",
			Buttons: []wa.Option{button("s:unlinked", "Yes, unlink"), button("s:menu", "No")}})
	case "unlinked":
		if err := c.Shop.Unlink(c.ctx, c.to); err != nil {
			return err
		}
		c.s.seller = seller{}
		return c.say("Unlinked. Send *sell* to link an account again.")
	}
	return c.sellerHome()
}

// sellerAnswer handles the typed reply to a question.
func (c *chat) sellerAnswer(step, text string) error {
	if text == "" {
		return c.say("Please type your answer, or send *cancel*.")
	}
	switch step {
	case "email":
		return c.emailGiven(text)
	case "code":
		return c.codeGiven(text)
	case "name":
		u, err := c.Shop.SignUpByWhatsApp(c.ctx, c.s.Email, text, c.to)
		if err != nil {
			return c.refuse(err)
		}
		c.s.Email, c.s.Step = "", ""
		return c.send(wa.Message{
			Text:    "Your account is ready, " + u.FullName + ". To also use the website, choose *Forgot password* there to set one.",
			Buttons: []wa.Option{button("s:newstore", "Create my store")},
		})
	}

	u, err := c.user()
	if err != nil {
		return err
	}
	if u == nil {
		return c.askEmail()
	}
	kind, field, _ := strings.Cut(step, ":")
	switch kind {
	case "add":
		return c.typedProduct(u, text)
	case "product":
		return c.setProductField(u, field, text)
	case "new":
		return c.newStoreAnswer(u, field, text)
	case "store":
		return c.setStoreField(u, field, text)
	case "drop":
		return c.storeDropped(u, text)
	case "reply":
		id, _ := strconv.ParseInt(c.s.ID, 10, 64)
		if err := c.Shop.Reply(c.ctx, u.ID, id, text); err != nil {
			return c.refuse(err)
		}
		c.s.Step = ""
		return c.done("Reply posted.")
	}
	c.s.Step = ""
	return c.sellerHome()
}

func (c *chat) done(text string) error {
	return c.send(wa.Message{Text: text, Buttons: []wa.Option{button("s:menu", "Shop menu")}})
}

func (c *chat) emailGiven(email string) error {
	hour := time.Now().Add(-time.Hour).Unix()
	kept := c.s.Codes[:0]
	for _, t := range c.s.Codes {
		if t > hour {
			kept = append(kept, t)
		}
	}
	c.s.Codes = kept
	if len(c.s.Codes) >= 3 {
		return c.say("You’ve asked for several codes. Please try again in an hour.")
	}
	t, err := c.Shop.StartLink(c.ctx, email)
	if err != nil {
		return c.refuse(err) // the step stays, so they can send the address again
	}
	c.s.Codes = append(c.s.Codes, time.Now().Unix())
	c.s.Token = t
	return c.ask("code", "Check your email and send me the 6-digit code. It works for 10 minutes.\n\nSend *sell* to start again.")
}

func (c *chat) codeGiven(code string) error {
	email, u, err := c.Shop.FinishLink(c.ctx, c.s.Token, code, c.to)
	if err != nil {
		return c.refuse(err)
	}
	c.s.Token = ""
	if u == nil {
		c.s.Email = email
		return c.ask("name", "Email confirmed. What’s your full name?")
	}
	if err := c.say("✅ Linked. Welcome, " + u.FullName + "."); err != nil {
		return err
	}
	return c.sellerHome()
}

var statusName = map[string]string{"new": "New", "confirmed": "Confirmed", "delivered": "Delivered"}

func (c *chat) shopOrders(u *shop.User) error {
	d, err := c.Shop.Dashboard(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(d.Orders) == 0 {
		return c.done("No orders yet. Share your store link to get your first one.")
	}
	var rows []wa.Option
	for _, status := range []string{"new", "confirmed", "delivered"} { // what needs action first
		for _, o := range d.Orders {
			if o.Status == status && len(rows) < 10 {
				rows = append(rows, wa.Option{ID: fmt.Sprintf("s:order:%d", o.ID),
					Title:       fmt.Sprintf("#%d · %s", o.ID, statusName[o.Status]),
					Description: shop.Naira(o.Total) + " · " + o.Buyer})
			}
		}
	}
	return c.send(wa.Message{Text: "Your orders, the ones to act on first.", ListName: "View orders", Rows: rows})
}

func (c *chat) shopOrder(u *shop.User, number int64) error {
	d, err := c.Shop.Dashboard(c.ctx, u.ID)
	if err != nil {
		return err
	}
	for _, o := range d.Orders {
		if o.ID != number {
			continue
		}
		text := fmt.Sprintf("*Order #%d* · %s\n", o.ID, statusName[o.Status])
		for _, i := range o.Items {
			text += fmt.Sprintf("%d × %s\n", i.Qty, i.Name)
		}
		text += fmt.Sprintf("*Total: %s*\n\n%s\n+%s\n%s", shop.Naira(o.Total), o.Buyer, o.Phone, o.Address)
		var buttons []wa.Option
		switch o.Status {
		case "new":
			buttons = append(buttons, button(fmt.Sprintf("s:confirm:%d", o.ID), "Confirm order"))
		case "confirmed":
			buttons = append(buttons, button(fmt.Sprintf("s:deliver:%d", o.ID), "Mark delivered"))
		}
		buttons = append(buttons, button("s:orders", "All orders"), button("s:menu", "Shop menu"))
		return c.send(wa.Message{Text: text, Buttons: buttons})
	}
	return c.shopOrders(u)
}

func (c *chat) setStatus(u *shop.User, number int64, status string) error {
	err := c.Shop.SetStatus(c.ctx, u.ID, number, status)
	if errors.Is(err, shop.ErrNotFound) {
		return c.shopOrder(u, number) // already moved on; show where it is
	}
	if err != nil {
		return c.refuse(err)
	}
	return c.shopOrder(u, number)
}

func (c *chat) shopReviews(u *shop.User) error {
	list, err := c.Shop.MyReviews(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(list) == 0 {
		return c.done("No reviews yet. They appear after a buyer confirms delivery.")
	}
	var rows []wa.Option
	for _, r := range list[:min(len(list), 10)] {
		about := r.Text
		if r.Reply == "" {
			about = "Needs a reply. " + about
		}
		rows = append(rows, wa.Option{ID: fmt.Sprintf("s:review:%d", r.ID),
			Title: strings.Repeat("⭐", r.Rating) + " " + r.Name, Description: about})
	}
	return c.send(wa.Message{Text: "Your latest reviews.", ListName: "Read reviews", Rows: rows})
}

func (c *chat) shopReview(u *shop.User, id int64) error {
	list, err := c.Shop.MyReviews(c.ctx, u.ID)
	if err != nil {
		return err
	}
	for _, r := range list {
		if r.ID != id {
			continue
		}
		text := fmt.Sprintf("%s %s\n%s\nBought: %s", strings.Repeat("⭐", r.Rating), r.Name, r.Text, r.Bought)
		label := "Reply"
		if r.Reply != "" {
			text += "\n\nYour reply: " + r.Reply
			label = "Change reply"
		}
		return c.send(wa.Message{Text: text,
			Buttons: []wa.Option{button(fmt.Sprintf("s:reply:%d", r.ID), label), button("s:reviews", "All reviews")}})
	}
	return c.shopReviews(u)
}

func (c *chat) share(u *shop.User) error {
	stores, err := c.Shop.MyStores(c.ctx, u.ID)
	if err != nil {
		return err
	}
	if len(stores) == 0 {
		return c.newStore(u)
	}
	text := "Forward these to your buyers:\n"
	for _, s := range stores {
		text += fmt.Sprintf("\n*%s*\n%s/store/%s\n", s.Name, c.WebURL, s.Slug)
	}
	return c.done(text)
}

func (c *chat) plan(u *shop.User) error {
	limit := shop.Plans[u.Plan]
	many := func(n int) string {
		if n == 0 {
			return "unlimited"
		}
		return strconv.Itoa(n)
	}
	text := fmt.Sprintf("*%s plan*\nStores: %s\nProducts: %s", strings.ToUpper(u.Plan[:1])+u.Plan[1:],
		many(limit.Stores), many(limit.Products))
	if u.Plan != "free" && u.PlanExpiresAt != nil {
		text += "\nEnds " + u.PlanExpiresAt.Format("2 January 2006")
	}
	return c.done(text + "\n\nPay or upgrade here:\n" + c.WebURL + "/dashboard/billing")
}
