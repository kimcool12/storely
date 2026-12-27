package server_test

import (
	"fmt"
	"testing"

	"storely/internal/bot"
	"storely/internal/config"
	"storely/internal/server"
)

func TestAdminConsole(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{WebURL: "https://example.test", AdminEmails: []string{"boss@example.com"}},
		sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	h := app.Routes()
	seller, boss, buyer := &client{t: t, h: h}, &client{t: t, h: h}, &client{t: t, h: h}
	seller.signup(sh, sellerJSON)
	boss.signup(sh, `{"full_name":"Boss","email":"boss@example.com","password":"long-password"}`)
	storeID := seller.do("POST", "/api/stores", storeJSON, 200)["id"].(string)
	product := int64(seller.do("POST", "/api/products",
		fmt.Sprintf(`{"store_id":%q,"name":"Shirt","price":5000}`, storeID), 200)["id"].(float64))
	const page = "/api/public/stores/adas-fashion-hub"
	order := fmt.Sprintf(`{"name":"Chidi","phone":"08011111111","address":"Ikeja","payment":"delivery","items":[{"product_id":%d,"qty":1}]}`, product)

	// nobody but a listed admin learns that these exist
	for _, path := range []string{"overview", "users", "stores", "payments", "signups", "moderation", "usage", "log"} {
		buyer.do("GET", "/api/admin/"+path, "", 401)
		seller.do("GET", "/api/admin/"+path, "", 404)
		boss.do("GET", "/api/admin/"+path, "", 200)
	}
	seller.do("POST", "/api/admin/stores/"+storeID, `{"suspended":true}`, 404)
	seller.do("POST", "/api/admin/moderation", fmt.Sprintf(`{"kind":"product","id":%d,"action":"hide"}`, product), 404)

	// visits and reports from buyers
	buyer.do("POST", page+"/visit", "", 200)
	buyer.do("POST", page+"/visit", "", 200)
	if got := boss.do("GET", "/api/admin/usage", "", 200); got["visits"].(float64) != 2 {
		t.Fatal(got)
	}
	report := func(id int64, reason string, want int) {
		t.Helper()
		buyer.do("POST", "/api/public/reports", fmt.Sprintf(`{"kind":"product","id":%d,"reason":%q}`, id, reason), want)
	}
	report(product, "because", 400)
	report(999999, "Offensive", 404)
	report(product, "Scam or fake", 200)
	items := boss.do("GET", "/api/admin/moderation", "", 200)["items"].([]any)
	if len(items) != 1 || items[0].(map[string]any)["reasons"] != "Scam or fake" {
		t.Fatal(items)
	}

	// hiding takes it off the shelf and out of new orders; the seller can't undo it
	boss.do("POST", "/api/admin/moderation", fmt.Sprintf(`{"kind":"product","id":%d,"action":"hide"}`, product), 200)
	if got := buyer.do("GET", page, "", 200)["products"].([]any); len(got) != 0 {
		t.Fatal("still shown:", got)
	}
	buyer.do("POST", page+"/orders", order, 409)
	seller.do("PATCH", fmt.Sprintf("/api/products/%d", product), `{"available":true,"hidden":false}`, 200)
	buyer.do("POST", page+"/orders", order, 409)
	boss.do("POST", "/api/admin/moderation", fmt.Sprintf(`{"kind":"product","id":%d,"action":"restore"}`, product), 200)

	// suspension switches the whole store off
	boss.do("POST", "/api/admin/stores/"+storeID, `{"suspended":true}`, 200)
	if got := buyer.do("GET", page, "", 200)["store"].(map[string]any); got["active"] != false {
		t.Fatal(got)
	}
	buyer.do("POST", page+"/orders", order, 409)
	seller.do("POST", "/api/products", fmt.Sprintf(`{"store_id":%q,"name":"More","price":1}`, storeID), 409)
	boss.do("POST", "/api/admin/stores/"+storeID, `{"suspended":false}`, 200)
	number := buyer.do("POST", page+"/orders", order, 200)

	// a hidden review stops counting towards the rating
	ref := number["ref"].(string)
	id := int64(number["number"].(float64))
	seller.do("PATCH", fmt.Sprintf("/api/orders/%d", id), `{"status":"confirmed"}`, 200)
	seller.do("PATCH", fmt.Sprintf("/api/orders/%d", id), `{"status":"delivered"}`, 200)
	buyer.do("POST", "/api/public/orders/"+ref+"/confirm", "", 200)
	if err := sh.SubmitReview(t.Context(), ref, 1, "rude words", ""); err != nil {
		t.Fatal(err)
	}
	var review int64
	if err := sh.DB.QueryRow(t.Context(), `select id from reviews`).Scan(&review); err != nil {
		t.Fatal(err)
	}
	boss.do("POST", "/api/admin/moderation", fmt.Sprintf(`{"kind":"review","id":%d,"action":"hide"}`, review), 200)
	public := buyer.do("GET", page, "", 200)
	if len(public["reviews"].([]any)) != 0 || public["stats"].(map[string]any)["rating"] != nil {
		t.Fatal(public)
	}
	sh.Wait()
	if got := boss.do("GET", "/api/admin/log", "", 200)["entries"].([]any); len(got) != 5 {
		t.Fatal("every action is logged:", got)
	}
}
