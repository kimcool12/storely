package server_test

import (
	"context"
	"fmt"
	"strings"
	"testing"

	"storely/internal/bot"
	"storely/internal/config"
	"storely/internal/server"
	"storely/internal/shop"
	wa "storely/internal/whatsapp"
)

func TestSellerRunsShopFromWhatsApp(t *testing.T) {
	sh := newShop(t)
	ctx := context.Background()
	out := &recorder{}
	sh.Notify = func(ctx context.Context, to, text string, order int64) error {
		return out.Send(ctx, to, bot.Notice(text, order))
	}
	b := &bot.Bot{Shop: sh, Out: out, WebURL: "https://example.test",
		Media: func(context.Context, string) ([]byte, error) { return jpeg, nil }}
	app := server.New(config.Config{WebURL: "https://example.test", UploadDir: t.TempDir()}, sh, b)
	defer app.Close()
	b.Pictures = app.Pictures()

	n := 0
	send := func(in wa.Incoming) wa.Message {
		t.Helper()
		n++
		in.ID = fmt.Sprint(n)
		if err := b.Handle(ctx, in); err != nil {
			t.Fatal(in, err)
		}
		sh.Wait()
		return out.last()
	}
	const phone, stranger = "2348033333333", "2348044444444"
	say := func(text string) wa.Message { return send(wa.Incoming{From: phone, Text: text}) }
	tap := func(id string) wa.Message { return send(wa.Incoming{From: phone, Choice: id}) }
	photo := func(caption string) wa.Message {
		return send(wa.Incoming{From: phone, Text: caption, Image: "media-1"})
	}
	want := func(m wa.Message, part string) {
		t.Helper()
		if !strings.Contains(m.Text, part) {
			t.Fatalf("want %q in:\n%s", part, m.Text)
		}
	}
	const email = "ada@example.com"

	// nothing is linked, so a tapped seller button only asks who you are
	want(send(wa.Incoming{From: stranger, Choice: "s:orders"}), "Send the email")

	want(say("sell"), "Send the email")
	want(say(email), "6-digit code")
	right := code(t, sh, email)
	wrong := "000000"
	if right == wrong {
		wrong = "111111"
	}
	want(say(wrong), "wrong or has expired")
	want(say(right), "full name")
	want(say("Ada Obi"), "account is ready")

	want(tap("s:newstore"), "name?")
	want(say("Ada Fashion"), "/store/ada-fashion")
	if m := say("ok"); len(m.Rows) == 0 {
		t.Fatal("expected categories:", m.Text)
	}
	want(tap("s:category:Fashion"), "city")
	want(say("Lagos"), "delivery")
	want(say("1,500"), "is live")

	// a catalogue: captioned photos, one captioned after, one without a photo
	want(photo("Blue shirt, 5,000\nCotton, all sizes"), "Added *Blue shirt* at ₦5,000")
	want(photo(""), "What’s it called")
	want(say("Red cap 2k"), "Added *Red cap* at ₦2,000")
	want(say("Belt N1500"), "Added *Belt* at ₦1,500")
	want(say("done"), "Your shop")

	list := tap("s:products")
	if len(list.Rows) != 3 {
		t.Fatal("products:", list.Rows)
	}
	var shirt, cap string
	for _, r := range list.Rows {
		switch r.Title {
		case "Blue shirt":
			shirt = strings.TrimPrefix(r.ID, "s:item:")
		case "Red cap":
			cap = strings.TrimPrefix(r.ID, "s:item:")
		}
	}
	if m := tap("s:item:" + shirt); !strings.Contains(m.Text, "Cotton") || m.ImageURL == "" {
		t.Fatal("product card:", m)
	}
	tap("s:edit:" + shirt)
	tap("s:field:price")
	want(say("6000"), "₦6,000")
	want(tap("s:toggle:"+shirt), "Out of stock")
	tap("s:toggle:" + shirt)
	tap("s:delete:" + cap)
	want(tap("s:deleted:"+cap), "Deleted")

	// an order reaches the phone and is handled there
	var shirtID int64
	fmt.Sscan(shirt, &shirtID)
	number, _, err := sh.PlaceOrder(ctx, shop.NewOrder{Slug: "ada-fashion", Name: "Chidi", Phone: "08011111111",
		Address: "12 Allen Avenue", Payment: "delivery", Items: []shop.Item{{ProductID: shirtID, Qty: 2}}})
	if err != nil {
		t.Fatal(err)
	}
	sh.Wait()
	ping := out.last()
	want(ping, "New order #")
	if len(ping.Buttons) == 0 || ping.Buttons[0].ID != fmt.Sprintf("s:confirm:%d", number) {
		t.Fatal("alert buttons:", ping.Buttons)
	}
	if m := say("orders"); len(m.Rows) != 1 {
		t.Fatal("orders:", m)
	}
	want(tap(ping.Buttons[0].ID), "Confirmed")
	want(tap(fmt.Sprintf("s:deliver:%d", number)), "Delivered")

	// a second seller cannot touch the first one's things
	storeID := ""
	if err := sh.DB.QueryRow(ctx, `select id::text from stores where slug = 'ada-fashion'`).Scan(&storeID); err != nil {
		t.Fatal(err)
	}
	other := func(text, choice string) wa.Message {
		return send(wa.Incoming{From: stranger, Text: text, Choice: choice})
	}
	other("sell", "")
	other("bo@example.com", "")
	other(code(t, sh, "bo@example.com"), "")
	want(other("Bo Ade", ""), "account is ready")
	want(other("", "s:item:"+shirt), "Not found")
	want(other("", "s:deleted:"+shirt), "Not found")
	want(other("", "s:store:"+storeID), "Not found")
	want(other("", "s:into:"+storeID), "Not found")
	if m := other("", fmt.Sprintf("s:order:%d", number)); strings.Contains(m.Text, "Allen Avenue") {
		t.Fatal("another seller saw the order")
	}

	// deleting a store needs its link typed
	tap("s:store:" + storeID)
	tap("s:drop:" + storeID)
	want(say("yes"), "nothing was deleted")

	// a password reset throws the phone off the account
	token, err := sh.ForgotPassword(ctx, email)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := sh.ResetPassword(ctx, token, code(t, sh, email), "a-new-password"); err != nil {
		t.Fatal(err)
	}
	want(tap("s:orders"), "Send the email")
}

func TestPhotoMessagesAreRead(t *testing.T) {
	body := `{"entry":[{"changes":[{"value":{"messages":[{"id":"w1","from":"234","type":"image","image":{"id":"m9","caption":"Hat, 500"}}]}}]}]}`
	got, err := wa.Parse([]byte(body), "")
	if err != nil || len(got) != 1 || got[0].Image != "m9" || got[0].Text != "Hat, 500" {
		t.Fatal(got, err)
	}
}
