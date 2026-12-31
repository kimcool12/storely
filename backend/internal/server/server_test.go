package server_test

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"

	"storely/internal/bot"
	"storely/internal/config"
	"storely/internal/db"
	"storely/internal/mail"
	"storely/internal/server"
	"storely/internal/shop"
	wa "storely/internal/whatsapp"
)

type recorder struct {
	mu   sync.Mutex
	sent []wa.Message
}

func (r *recorder) Send(_ context.Context, _ string, m wa.Message) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.sent = append(r.sent, m)
	return nil
}

func (r *recorder) last() wa.Message {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.sent[len(r.sent)-1]
}

// newShop needs TEST_DATABASE_URL pointing at a throwaway Postgres.
func newShop(t *testing.T) *shop.Shop {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	pool, err := db.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if _, err := pool.Exec(ctx, "drop schema public cascade; create schema public"); err != nil {
		t.Fatal(err)
	}
	for range 2 { // the schema is applied on every start, so it must be re-runnable
		if err := db.Migrate(ctx, pool); err != nil {
			t.Fatal(err)
		}
	}
	pool.Reset() // cached statements point at the dropped schema
	box := &inbox{codes: map[string]string{}}
	inboxes.Store(t, box)
	return &shop.Shop{DB: pool, WebURL: "https://example.test", Mail: box.take}
}

var inboxes sync.Map

type inbox struct {
	mu    sync.Mutex
	codes map[string]string // by address: the latest code sent there
}

func (b *inbox) take(m mail.Message) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if m.Code != "" {
		b.codes[m.To] = m.Code
	}
	return nil
}

func code(t *testing.T, sh *shop.Shop, email string) string {
	sh.Wait()
	v, _ := inboxes.Load(t)
	b := v.(*inbox)
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.codes[email]
}

// signup does both steps: the details, then the emailed code.
func (c *client) signup(sh *shop.Shop, body string) {
	c.t.Helper()
	var in struct{ Email string }
	json.Unmarshal([]byte(body), &in)
	token := c.do("POST", "/api/auth/signup", body, 200)["token"].(string)
	c.do("POST", "/api/auth/verify", fmt.Sprintf(`{"token":%q,"code":%q}`, token, code(c.t, sh, in.Email)), 200)
}

type client struct {
	t      *testing.T
	h      http.Handler
	cookie *http.Cookie
	origin string
}

func (c *client) send(method, path, contentType string, body io.Reader, want int) map[string]any {
	c.t.Helper()
	req := httptest.NewRequest(method, path, body)
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("X-Forwarded-For", "203.0.113.7")
	if c.cookie != nil {
		req.AddCookie(c.cookie)
	}
	if c.origin != "" {
		req.Header.Set("Origin", c.origin)
	}
	res := httptest.NewRecorder()
	c.h.ServeHTTP(res, req)
	if res.Code != want {
		c.t.Fatalf("%s %s: got %d want %d: %s", method, path, res.Code, want, res.Body)
	}
	if got := res.Result().Cookies(); len(got) > 0 {
		c.cookie = got[0]
	}
	var out any
	json.Unmarshal(res.Body.Bytes(), &out)
	if m, ok := out.(map[string]any); ok {
		return m
	}
	return map[string]any{"list": out}
}

func (c *client) do(method, path, body string, want int) map[string]any {
	c.t.Helper()
	return c.send(method, path, "application/json", strings.NewReader(body), want)
}

func (c *client) upload(path, field string, fields map[string]string, data []byte, want int) map[string]any {
	c.t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range fields {
		w.WriteField(k, v)
	}
	if data != nil {
		f, _ := w.CreateFormFile(field, "a.jpg")
		f.Write(data)
	}
	w.Close()
	return c.send("POST", path, w.FormDataContentType(), &buf, want)
}

var jpeg = append([]byte{0xff, 0xd8, 0xff, 0xe0}, make([]byte, 64)...)

const sellerJSON = `{"full_name":"Ada Obi","email":"ada@example.com","password":"long-password"}`
const storeJSON = `{"name":"Ada's Fashion Hub","slug":"adas-fashion-hub","category":"Fashion","city":"Lagos","whatsapp_number":"0803 000 0000","delivery_fee":1500}`

func TestSellerAndBuyer(t *testing.T) {
	sh := newShop(t)
	uploads := t.TempDir()
	app := server.New(config.Config{WebURL: "https://example.test", UploadDir: uploads, TrustedProxies: 1}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	h := app.Routes()
	seller := &client{t: t, h: h}
	stranger := &client{t: t, h: h}
	buyer := &client{t: t, h: h}

	seller.do("GET", "/api/me", "", 401)
	seller.signup(sh, sellerJSON)
	if !seller.cookie.HttpOnly || !seller.cookie.Secure {
		t.Fatal("session cookie must be HttpOnly and Secure")
	}
	seller.do("POST", "/api/auth/signup", sellerJSON, 409)
	evil := &client{t: t, h: h, cookie: seller.cookie, origin: "https://evil.test"}
	evil.do("POST", "/api/stores", storeJSON, 403)

	storeID := seller.do("POST", "/api/stores", storeJSON, 200)["id"].(string)
	seller.do("POST", "/api/stores", strings.Replace(storeJSON, "adas-fashion-hub", "second", 1), 402) // free: 1 store
	seller.do("PATCH", "/api/stores/"+storeID, `{"brand_color":"#112233"}`, 402)                       // free: no branding

	seller.upload("/api/stores/"+storeID+"/uploads", "file", nil, []byte("<html>"), 400)
	image := seller.upload("/api/stores/"+storeID+"/uploads", "file", nil, jpeg, 200)["url"].(string)
	stranger.signup(sh, strings.Replace(sellerJSON, "ada@", "eve@", 1))
	stranger.upload("/api/stores/"+storeID+"/uploads", "file", nil, jpeg, 404)

	seller.do("POST", "/api/products", `{"store_id":"`+storeID+`","name":"x","price":1,"image_url":"/uploads/`+storeID+`/../../secret.jpg"}`, 400)
	product := fmt.Sprint(seller.do("POST", "/api/products", `{"store_id":"`+storeID+`","name":"Shirt","price":10000,"image_url":"`+image+`"}`, 200)["id"])
	stranger.do("PATCH", "/api/products/"+product, `{"price":1}`, 404)
	stranger.do("DELETE", "/api/products/"+product, "", 404)
	stranger.do("DELETE", "/api/stores/"+storeID, "", 404)
	buyer.send("GET", image, "", nil, 200)
	buyer.send("GET", "/uploads/"+storeID+"/", "", nil, 404)

	// the client cannot set the price
	order := `{"name":"Chidi","phone":"0801 111 1111","address":"Ikeja","payment":"delivery","items":[{"product_id":` + product + `,"qty":2,"price":1}]}`
	ref := buyer.do("POST", "/api/public/stores/adas-fashion-hub/orders", order, 200)["ref"].(string)
	if got := buyer.do("GET", "/api/public/orders/"+ref, "", 200)["total"]; got != 21500.0 {
		t.Fatal("total:", got)
	}
	buyer.do("GET", "/api/public/orders/1000-wrong", "", 404)
	dashboard, _ := json.Marshal(seller.do("GET", "/api/orders", "", 200))
	if strings.Contains(string(dashboard), strings.Split(ref, "-")[1]) {
		t.Fatal("the seller must never see the buyer's private token")
	}

	buyer.do("POST", "/api/public/orders/"+ref+"/confirm", "", 409)
	seller.do("PATCH", "/api/orders/1000", `{"status":"delivered"}`, 404) // cannot skip a step
	stranger.do("PATCH", "/api/orders/1000", `{"status":"confirmed"}`, 404)
	seller.do("PATCH", "/api/orders/1000", `{"status":"confirmed"}`, 200)
	seller.do("PATCH", "/api/orders/1000", `{"status":"delivered"}`, 200)

	review := map[string]string{"rating": "5", "text": "Great"}
	buyer.upload("/api/public/orders/"+ref+"/review", "photo", review, jpeg, 409) // not confirmed yet
	buyer.do("POST", "/api/public/orders/"+ref+"/confirm", "", 200)
	buyer.upload("/api/public/orders/"+ref+"/review", "photo", review, jpeg, 200)
	buyer.upload("/api/public/orders/"+ref+"/review", "photo", review, nil, 409)
	public := buyer.do("GET", "/api/public/stores/adas-fashion-hub", "", 200)
	if len(public["reviews"].([]any)) != 1 || public["stats"].(map[string]any)["orders"] != 1.0 {
		t.Fatal(public)
	}
	if unread := seller.do("GET", "/api/notifications", "", 200)["unread"]; unread != 3.0 { // order, received, review
		t.Fatal("alerts:", unread)
	}

	seller.do("POST", "/api/auth/logout", "", 200)
	seller.do("GET", "/api/me", "", 401)
	guess := &client{t: t, h: h}
	for range 6 {
		guess.do("POST", "/api/auth/login", `{"email":"ada@example.com","password":"nope"}`, 401)
	}
	guess.do("POST", "/api/auth/login", `{"email":"ada@example.com","password":"long-password"}`, 429)
}

func TestBachsPayment(t *testing.T) {
	sh := newShop(t)
	var asked map[string]any
	bachs := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewDecoder(r.Body).Decode(&asked)
		io.WriteString(w, `{"checkout_id":"chk_1","checkout_url":"https://pay.example/chk_1"}`)
	}))
	defer bachs.Close()
	app := server.New(config.Config{WebURL: "https://example.test", BachsKey: "sk_sandbox_x",
		BachsURL: bachs.URL, BachsWebhookSecret: "whsec"}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	seller := &client{t: t, h: app.Routes()}
	seller.signup(sh, sellerJSON)

	seller.do("POST", "/api/billing/checkout", `{"plan":"free","months":1}`, 400)
	got := seller.do("POST", "/api/billing/checkout", `{"plan":"pro","months":2}`, 200)
	if got["checkout_url"] != "https://pay.example/chk_1" || asked["pricing"].(map[string]any)["amount"] != "20000.00" {
		t.Fatal(got, asked)
	}

	hook := func(body, secret string, at time.Time, want int) {
		t.Helper()
		mac := hmac.New(sha256.New, []byte(secret))
		fmt.Fprintf(mac, "%d.%s", at.Unix(), body)
		req := httptest.NewRequest("POST", "/webhooks/bachs", strings.NewReader(body))
		req.Header.Set("X-Bachs-Signature-V2", fmt.Sprintf("t=%d,v1=%s", at.Unix(), hex.EncodeToString(mac.Sum(nil))))
		res := httptest.NewRecorder()
		seller.h.ServeHTTP(res, req)
		if res.Code != want {
			t.Fatal(res.Code, want)
		}
	}
	paid := func(amount string) string {
		return `{"id":"evt_1","type":"collection.succeeded","data":{"checkout_id":"chk_1","amount":"` + amount + `","currency":"NGN"}}`
	}
	plan := func() string { return seller.do("GET", "/api/me", "", 200)["user"].(map[string]any)["plan"].(string) }

	hook(paid("20000.00"), "wrong", time.Now(), 400)
	hook(paid("20000.00"), "whsec", time.Now().Add(-time.Hour), 400) // replayed
	hook(paid("100.00"), "whsec", time.Now(), 200)                  // underpaid
	if plan() != "free" {
		t.Fatal("plan given without proper payment")
	}
	hook(paid("20000.00"), "whsec", time.Now(), 200)
	hook(paid("20000.00"), "whsec", time.Now(), 200) // delivered twice
	var days float64
	if err := sh.DB.QueryRow(context.Background(),
		`select extract(epoch from plan_expires_at - now())/86400 from users`).Scan(&days); err != nil {
		t.Fatal(err)
	}
	if plan() != "pro" || days < 59 || days > 60.1 {
		t.Fatal(plan(), days)
	}
}

func TestBotShoppingAndWebhook(t *testing.T) {
	sh := newShop(t)
	ctx := context.Background()
	out := &recorder{}
	sh.BuyerText = func(ctx context.Context, to, text string) error { return out.Send(ctx, to, wa.Message{Text: text}) }
	b := &bot.Bot{Shop: sh, Out: out, WebURL: "https://example.test"}
	app := server.New(config.Config{AppSecret: "secret", VerifyToken: "verify"}, sh, b)
	h := app.Routes()

	owner := &client{t: t, h: h}
	owner.signup(sh, sellerJSON)
	storeID := owner.do("POST", "/api/stores", storeJSON, 200)["id"].(string)
	var first string
	for i := 1; i <= 10; i++ {
		id := fmt.Sprint(owner.do("POST", "/api/products",
			fmt.Sprintf(`{"store_id":%q,"name":"Shirt %d","price":%d}`, storeID, i, i*1000), 200)["id"])
		if i == 2 {
			first = id
		}
	}
	owner.do("POST", "/api/products", `{"store_id":"`+storeID+`","name":"Eleventh","price":1}`, 402) // free: 10

	n := 0
	send := func(from, text, choice string) wa.Message {
		t.Helper()
		n++
		if err := b.Handle(ctx, wa.Incoming{ID: fmt.Sprint(n), From: from, Text: text, Choice: choice}); err != nil {
			t.Fatal(text, choice, err)
		}
		return out.last()
	}
	const buyer = "2348011111111"
	say := func(text string) wa.Message { return send(buyer, text, "") }
	tap := func(id string) wa.Message { return send(buyer, "", id) }
	want := func(m wa.Message, part string) {
		t.Helper()
		if !strings.Contains(m.Text, part) {
			t.Fatalf("want %q in:\n%s", part, m.Text)
		}
	}

	want(say("shop adas-fashion-hub"), "Ada's Fashion Hub")
	if list := tap("browse"); len(list.Rows) != 10 {
		t.Fatalf("want 10 products, got %d", len(list.Rows))
	}
	want(tap("add:"+first), "1 × Shirt 2")
	want(tap("add:"+first), "2 × Shirt 2")
	tap("checkout")
	say("Chidi Okoro")
	say("12 Allen Avenue, Ikeja")
	want(tap("pay:delivery"), "Phone: 08011111111")
	placed := tap("place")
	want(placed, "Order #1000 placed")

	ref := regexp.MustCompile(`example\.test/order/(\S+)`).FindStringSubmatch(placed.Text)[1]
	forSeller, err := url.QueryUnescape(regexp.MustCompile(`https://wa\.me/\S+`).FindString(placed.Text))
	if err != nil || strings.Contains(forSeller, strings.TrimPrefix(ref, "1000-")) {
		t.Fatal("the seller's message must not contain the buyer's private token")
	}

	owner.do("PATCH", "/api/orders/1000", `{"status":"confirmed"}`, 200)
	sh.Wait()
	want(out.last(), "confirmed your order #1000")
	owner.do("PATCH", "/api/orders/1000", `{"status":"delivered"}`, 200)
	sh.Wait()
	want(out.last(), "delivered")

	before := len(out.sent)
	send("2348022222222", "", "received:"+ref)
	if len(out.sent) != before {
		t.Fatal("another number must not be able to confirm the order")
	}
	want(say("orders"), "Did order #1000 arrive?")
	tap("received:" + ref)
	tap("rate:5")
	want(say("Arrived fast"), "verified review")

	// the webhook: signature, verification, and one answer per message id
	call := func(method, target, body, signature string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, target, strings.NewReader(body))
		req.Header.Set("X-Hub-Signature-256", signature)
		res := httptest.NewRecorder()
		h.ServeHTTP(res, req)
		return res
	}
	body := `{"entry":[{"changes":[{"value":{"messages":[{"id":"wamid.1","from":"2348011111111","type":"text","text":{"body":"hi"}}]}}]}]}`
	mac := hmac.New(sha256.New, []byte("secret"))
	mac.Write([]byte(body))
	signed := "sha256=" + hex.EncodeToString(mac.Sum(nil))
	before = len(out.sent)
	if got := call("POST", "/webhook", body, "sha256=00").Code; got != http.StatusUnauthorized {
		t.Fatal("bad signature accepted:", got)
	}
	for range 2 { // Meta may deliver twice
		if got := call("POST", "/webhook", body, signed).Code; got != http.StatusOK {
			t.Fatal(got)
		}
	}
	if got := call("GET", "/webhook?hub.mode=subscribe&hub.verify_token=verify&hub.challenge=42", "", "").Body.String(); got != "42" {
		t.Fatal("verification:", got)
	}
	app.Close()
	if len(out.sent) != before+1 {
		t.Fatalf("a repeated delivery must be answered once, got %d", len(out.sent)-before)
	}
}

// Without a reverse proxy, faking X-Forwarded-For must not reset the limit.
func TestFakeAddressDoesNotBypassLoginLimit(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	h := app.Routes()
	for i := range 21 {
		req := httptest.NewRequest("POST", "/api/auth/login", strings.NewReader(`{"email":"a@b.co","password":"nope"}`))
		req.Header.Set("X-Forwarded-For", fmt.Sprintf("10.0.0.%d", i))
		res := httptest.NewRecorder()
		h.ServeHTTP(res, req)
		want := http.StatusUnauthorized
		if i == 20 {
			want = http.StatusTooManyRequests
		}
		if res.Code != want {
			t.Fatal(i, res.Code)
		}
	}
}

func TestUnchangedDataIsNotResent(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{WebURL: "https://example.test"}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	seller := &client{t: t, h: app.Routes()}
	seller.signup(sh, sellerJSON)

	get := func(tag string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("GET", "/api/me", nil)
		req.AddCookie(seller.cookie)
		req.Header.Set("If-None-Match", tag)
		res := httptest.NewRecorder()
		seller.h.ServeHTTP(res, req)
		return res
	}
	first := get("")
	if first.Code != 200 || first.Header().Get("Cache-Control") != "private, no-cache" {
		t.Fatal(first.Code, first.Header())
	}
	if again := get(first.Header().Get("ETag")); again.Code != 304 || again.Body.Len() != 0 {
		t.Fatal("expected not modified:", again.Code)
	}
	seller.do("PATCH", "/api/me", `{"full_name":"Ada Changed"}`, 200)
	if after := get(first.Header().Get("ETag")); after.Code != 200 {
		t.Fatal("changed data must be sent:", after.Code)
	}
}

func TestEmailCodes(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{WebURL: "https://example.test"}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	user := &client{t: t, h: app.Routes()}
	body := func(token, code string) string {
		return fmt.Sprintf(`{"token":%q,"code":%q,"password":"another-password"}`, token, code)
	}
	wrong := func(right string) string {
		if right == "000000" {
			return "111111"
		}
		return "000000"
	}
	const email = "ada@example.com"

	// no account exists until the code comes back
	token := user.do("POST", "/api/auth/signup", sellerJSON, 200)["token"].(string)
	user.do("POST", "/api/auth/login", `{"email":"ada@example.com","password":"long-password"}`, 401)
	right := code(t, sh, email)
	if len(right) != 6 {
		t.Fatal("code:", right)
	}
	// five wrong guesses kill the request, even for the right code
	for range 5 {
		user.do("POST", "/api/auth/verify", body(token, wrong(right)), 400)
	}
	user.do("POST", "/api/auth/verify", body(token, right), 400)

	user.signup(sh, sellerJSON)
	user.do("GET", "/api/me", "", 200)

	// a sign-up code cannot reset a password, and an unknown email looks the same
	user.do("POST", "/api/auth/forgot", `{"email":"nobody@example.com"}`, 200)
	token = user.do("POST", "/api/auth/forgot", `{"email":"ADA@example.com"}`, 200)["token"].(string)
	right = code(t, sh, email)
	user.do("POST", "/api/auth/verify", body(token, right), 400)
	user.do("POST", "/api/auth/reset", body(token, wrong(right)), 400)
	user.do("POST", "/api/auth/reset", body(token, right), 200)
	user.do("POST", "/api/auth/reset", body(token, right), 400) // single use
	user.do("POST", "/api/auth/login", `{"email":"ada@example.com","password":"another-password"}`, 200)
}
