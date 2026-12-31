package server_test

import (
	"fmt"
	"testing"

	"storely/internal/bot"
	"storely/internal/config"
	"storely/internal/server"
)

func TestStoreDesignIsForPaidPlans(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{WebURL: "https://example.test", UploadDir: t.TempDir()}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	owner := &client{t: t, h: app.Routes()}
	owner.signup(sh, sellerJSON)
	id := owner.do("POST", "/api/stores", storeJSON, 200)["id"].(string)
	patch := func(theme string, want int) {
		t.Helper()
		owner.do("PATCH", "/api/stores/"+id, `{"theme":`+theme+`}`, want)
	}
	shown := func() map[string]any {
		t.Helper()
		// a fresh server each time, past the short public cache
		fresh := server.New(config.Config{}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
		defer fresh.Close()
		visitor := &client{t: t, h: fresh.Routes()}
		return visitor.do("GET", "/api/public/stores/adas-fashion-hub", "", 200)["store"].(map[string]any)["theme"].(map[string]any)
	}
	plan := func(name string) {
		if _, err := sh.DB.Exec(t.Context(), `update users set plan = $1, plan_expires_at = null`, name); err != nil {
			t.Fatal(err)
		}
	}

	patch(`{"layout":"list"}`, 402)
	plan("pro")
	patch(`{"layout":"list","font":"classic","instagram":"@ada.hub","headline":"New in"}`, 200)
	if got := shown(); got["layout"] != "list" || got["instagram"] != "ada.hub" || got["headline"] != "New in" {
		t.Fatal(got)
	}
	for _, bad := range []string{
		`{"layout":"spiral"}`,
		`{"instagram":"https://evil.example"}`,
		`{"banner":"https://evil.example/a.jpg"}`,
		fmt.Sprintf(`{"banner":"/uploads/%s/00000000000000000000000000000000.jpg"}`, "someone-else"),
	} {
		patch(bad, 400)
	}
	banner := owner.upload("/api/stores/"+id+"/uploads", "file", nil, jpeg, 200)["url"].(string)
	patch(fmt.Sprintf(`{"banner":%q}`, banner), 200)
	if got := shown(); got["banner"] != banner {
		t.Fatal(got)
	}

	// a lapsed plan falls back to the standard look without losing the design
	plan("free")
	if got := shown(); len(got) != 0 {
		t.Fatal("free plans show the standard page:", got)
	}
	plan("pro")
	if got := shown(); got["banner"] != banner {
		t.Fatal("design lost:", got)
	}
}

func TestWebsiteBuilderIsForBusiness(t *testing.T) {
	sh := newShop(t)
	app := server.New(config.Config{WebURL: "https://example.test", UploadDir: t.TempDir()}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
	defer app.Close()
	owner := &client{t: t, h: app.Routes()}
	owner.signup(sh, sellerJSON)
	id := owner.do("POST", "/api/stores", storeJSON, 200)["id"].(string)
	plan := func(name string) {
		if _, err := sh.DB.Exec(t.Context(), `update users set plan = $1, plan_expires_at = null`, name); err != nil {
			t.Fatal(err)
		}
	}
	patch := func(theme string, want int) {
		t.Helper()
		owner.do("PATCH", "/api/stores/"+id, `{"theme":`+theme+`}`, want)
	}
	public := func(path string) map[string]any {
		t.Helper()
		fresh := server.New(config.Config{}, sh, &bot.Bot{Shop: sh, Out: &recorder{}})
		defer fresh.Close()
		return (&client{t: t, h: fresh.Routes()}).do("GET", "/api/public/stores/adas-fashion-hub"+path, "", 200)
	}
	shown := func() map[string]any { return public("")["store"].(map[string]any)["theme"].(map[string]any) }
	const built = `{"loader":"pulse","sections":[{"type":"hero","title":"Hello"},{"type":"products","hidden":true}]}`

	plan("pro")
	patch(built, 402)
	patch(`{"headline":"Pro can still design"}`, 200)
	plan("business")
	patch(built, 200)
	got := shown()
	if got["loader"] != "pulse" || len(got["sections"].([]any)) != 2 {
		t.Fatal(got)
	}
	if got["sections"].([]any)[1].(map[string]any)["hidden"] != nil {
		t.Fatal("the products section must stay visible")
	}
	if public("/brand")["loader"] != "pulse" {
		t.Fatal("loading screen not sent")
	}
	for _, bad := range []string{
		`{"loader":"spin-forever"}`,
		`{"sections":[{"type":"hero"}]}`,
		`{"sections":[{"type":"script"},{"type":"products"}]}`,
		`{"sections":[{"type":"products"},{"type":"story","image":"https://evil.example/a.jpg"}]}`,
		`{"sections":[{"type":"products"},{"type":"gallery","items":[{"image":"https://evil.example/a.jpg"}]}]}`,
	} {
		patch(bad, 400)
	}

	// after a downgrade the built pages are kept but not shown
	plan("pro")
	if got := shown(); got["sections"] != nil || got["loader"] != nil {
		t.Fatal(got)
	}
	if public("/brand")["loader"] != "" {
		t.Fatal("pro stores use the Storely loading screen")
	}
	patch(built, 200) // sending back what is stored is fine
	plan("business")
	if len(shown()["sections"].([]any)) != 2 {
		t.Fatal("built pages lost")
	}
}
