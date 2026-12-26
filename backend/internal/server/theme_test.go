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
