package server

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"storely/internal/bachs"
	"storely/internal/shop"
)

const cookieName = "storely_session"

type handler func(w http.ResponseWriter, r *http.Request) (any, error)
type userHandler func(r *http.Request, u *shop.User) (any, error)

var tooMany = &shop.Error{Status: http.StatusTooManyRequests, Code: "slow_down",
	Message: "Too many attempts. Please try again later."}

func respond(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func respondError(w http.ResponseWriter, r *http.Request, err error) {
	var known *shop.Error
	if !errors.As(err, &known) {
		slog.Error("request failed", "path", r.URL.Path, "err", err)
		known = &shop.Error{Status: 500, Code: "server", Message: "Something went wrong. Please try again."}
	}
	respond(w, known.Status, map[string]string{"error": known.Code, "message": known.Message})
}

// sameOrigin stops other websites acting with a visitor's cookie.
func (s *Server) sameOrigin(r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true // not a browser
	}
	got, err1 := url.Parse(origin)
	want, err2 := url.Parse(s.cfg.WebURL)
	return err1 == nil && err2 == nil && got.Scheme == want.Scheme && got.Host == want.Host
}

func (s *Server) json(h handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		write := r.Method != http.MethodGet
		if write && !s.sameOrigin(r) {
			respondError(w, r, &shop.Error{Status: 403, Code: "origin", Message: "This request came from another site."})
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 3<<20)
		v, err := h(w, r)
		if write {
			s.forget()
		}
		if err != nil {
			respondError(w, r, err)
			return
		}
		if v == nil {
			v = map[string]bool{"ok": true}
		}
		if !write {
			respondRead(w, r, v, "private, no-cache")
			return
		}
		respond(w, http.StatusOK, v)
	}
}

// respondRead tags an answer with a fingerprint, so a browser or CDN that
// already has it gets an empty "not modified" reply.
func respondRead(w http.ResponseWriter, r *http.Request, v any, caching string) {
	body, err := json.Marshal(v)
	if err != nil {
		respondError(w, r, err)
		return
	}
	writeTagged(w, r, body, caching)
}

func writeTagged(w http.ResponseWriter, r *http.Request, body []byte, caching string) {
	sum := sha256.Sum256(body)
	tag := `W/"` + hex.EncodeToString(sum[:12]) + `"`
	w.Header().Set("ETag", tag)
	w.Header().Set("Cache-Control", caching)
	if r.Header.Get("If-None-Match") == tag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(body)
}

func session(r *http.Request) string {
	c, err := r.Cookie(cookieName)
	if err != nil {
		return ""
	}
	return c.Value
}

func (s *Server) user(h userHandler) http.HandlerFunc {
	return s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		u, err := s.shop.UserBySession(r.Context(), session(r))
		if errors.Is(err, shop.ErrNotFound) {
			return nil, &shop.Error{Status: 401, Code: "login", Message: "Please log in again."}
		}
		if err != nil {
			return nil, err
		}
		return h(r, u)
	})
}

func (s *Server) setSession(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: value, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: strings.HasPrefix(s.cfg.WebURL, "https://"), SameSite: http.SameSiteLaxMode})
}

func (s *Server) loggedIn(w http.ResponseWriter, value string) {
	s.setSession(w, value, int(shop.SessionLife.Seconds()))
}

// ip is the visitor's address as added by our own reverse proxy, or "" when
// there is none. The website's pass-through forwards whatever the visitor sent,
// so without a real proxy no header can be believed.
func (s *Server) ip(r *http.Request) string {
	n := s.cfg.TrustedProxies
	if n <= 0 {
		return ""
	}
	list := strings.Split(r.Header.Get("X-Forwarded-For"), ",")
	if len(list) >= n {
		if v := strings.TrimSpace(list[len(list)-n]); v != "" {
			return v
		}
	}
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	return host
}

// perIP limits one visitor. With no trustworthy address it lets the attempt
// through, rather than making every visitor share one allowance.
func (s *Server) perIP(kind, ip string, max int) bool {
	return ip == "" || s.limits.allow(kind+":"+ip, max, time.Hour)
}

func (s *Server) human(r *http.Request, token string) error {
	if s.cfg.TurnstileSecret == "" {
		return nil
	}
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	form := url.Values{"secret": {s.cfg.TurnstileSecret}, "response": {token}, "remoteip": {s.ip(r)}}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		"https://challenges.cloudflare.com/turnstile/v0/siteverify", strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	var out struct {
		Success bool `json:"success"`
	}
	if err := json.NewDecoder(res.Body).Decode(&out); err != nil {
		return err
	}
	if !out.Success {
		return &shop.Error{Status: 400, Code: "captcha", Message: "Please confirm you’re not a robot, then try again."}
	}
	return nil
}

func decode[T any](r *http.Request) (v T, err error) {
	if err = json.NewDecoder(r.Body).Decode(&v); err != nil {
		err = shop.Bad("The request could not be read.")
	}
	return
}

func pathID(r *http.Request) (int64, error) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return 0, shop.ErrNotFound
	}
	return id, nil
}

type credentials struct {
	FullName string `json:"full_name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Captcha  string `json:"captcha_token"`
	Token    string `json:"token"`
	Code     string `json:"code"`
}

// codeAllowed stops anyone filling a stranger’s inbox with codes.
func (s *Server) codeAllowed(email string) bool {
	return s.limits.allow("code:"+strings.ToLower(strings.TrimSpace(email)), 5, time.Hour)
}

func (s *Server) api(route func(string, http.HandlerFunc)) {
	sh := s.shop

	// ---- accounts ----
	route("POST /api/auth/signup", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		if !s.perIP("signup", s.ip(r), 10) || !s.limits.allow("signups", 300, time.Hour) {
			return nil, tooMany
		}
		if err := s.human(r, in.Captcha); err != nil {
			return nil, err
		}
		if !s.codeAllowed(in.Email) {
			return nil, tooMany
		}
		t, err := sh.StartSignUp(r.Context(), in.FullName, in.Email, in.Password)
		return map[string]string{"token": t}, err
	}))
	route("POST /api/auth/verify", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		if !s.perIP("code", s.ip(r), 30) {
			return nil, tooMany
		}
		t, err := sh.VerifySignUp(r.Context(), in.Token, in.Code)
		if err == nil {
			s.loggedIn(w, t)
		}
		return nil, err
	}))
	route("POST /api/auth/resend", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		if !s.perIP("resend", s.ip(r), 15) {
			return nil, tooMany
		}
		return nil, sh.ResendCode(r.Context(), in.Token)
	}))
	route("POST /api/auth/login", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		// Failures are counted per email, and more tightly per visitor and email
		// when the visitor's address is known.
		ip := s.ip(r)
		email := "login:" + strings.ToLower(strings.TrimSpace(in.Email))
		pair := email + "|" + ip
		if s.limits.full(email, 20, time.Hour) ||
			(ip != "" && (s.limits.full(pair, 6, time.Hour) || s.limits.full("login-ip:"+ip, 60, time.Hour))) {
			return nil, tooMany
		}
		if err := s.human(r, in.Captcha); err != nil {
			return nil, err
		}
		t, err := sh.Login(r.Context(), in.Email, in.Password)
		if err != nil {
			s.limits.allow(email, 20, time.Hour)
			if ip != "" {
				s.limits.allow(pair, 6, time.Hour)
				s.limits.allow("login-ip:"+ip, 60, time.Hour)
			}
			return nil, err
		}
		s.loggedIn(w, t)
		return nil, nil
	}))
	route("POST /api/auth/logout", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		s.setSession(w, "", -1)
		return nil, sh.Logout(r.Context(), session(r))
	}))
	route("POST /api/auth/forgot", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		if !s.perIP("forgot", s.ip(r), 5) || !s.codeAllowed(in.Email) {
			return nil, tooMany
		}
		if err := s.human(r, in.Captcha); err != nil {
			return nil, err
		}
		t, err := sh.ForgotPassword(r.Context(), in.Email)
		return map[string]string{"token": t}, err
	}))
	route("POST /api/auth/reset", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		if !s.perIP("code", s.ip(r), 30) {
			return nil, tooMany
		}
		t, err := sh.ResetPassword(r.Context(), in.Token, in.Code, in.Password)
		if err == nil {
			s.loggedIn(w, t)
		}
		return nil, err
	}))

	route("GET /api/me", s.user(func(r *http.Request, u *shop.User) (any, error) {
		stores, err := sh.MyStores(r.Context(), u.ID)
		if err != nil {
			return nil, err
		}
		products, unread, err := sh.Counts(r.Context(), u.ID)
		return map[string]any{"user": u, "stores": stores, "product_count": products, "unread": unread,
			"admin": slices.Contains(s.cfg.AdminEmails, strings.ToLower(u.Email))}, err
	}))
	route("PATCH /api/me", s.user(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[credentials](r)
		if err != nil {
			return nil, err
		}
		return nil, sh.Rename(r.Context(), u.ID, in.FullName)
	}))

	// ---- stores ----
	route("GET /api/slugs/{slug}", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		free, err := sh.SlugFree(r.Context(), r.PathValue("slug"))
		return map[string]bool{"available": free}, err
	}))
	route("POST /api/stores", s.user(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[shop.StoreInput](r)
		if err != nil {
			return nil, err
		}
		id, err := sh.CreateStore(r.Context(), u, in)
		return map[string]string{"id": id}, err
	}))
	route("PATCH /api/stores/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[shop.StoreInput](r)
		if err != nil {
			return nil, err
		}
		replaced, err := sh.UpdateStore(r.Context(), u.ID, r.PathValue("id"), in)
		for _, old := range replaced {
			s.removeUpload(old)
		}
		return nil, err
	}))
	route("DELETE /api/stores/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id := r.PathValue("id")
		err := sh.DeleteStore(r.Context(), u.ID, id)
		if err == nil {
			s.removeStoreUploads(id)
		}
		return nil, err
	}))
	route("GET /api/stores/{id}/progress", s.user(func(r *http.Request, u *shop.User) (any, error) {
		st, err := sh.Owned(r.Context(), u.ID, r.PathValue("id"))
		if err != nil {
			return nil, err
		}
		return sh.Progress(r.Context(), st.ID)
	}))
	route("POST /api/stores/{id}/uploads", s.user(func(r *http.Request, u *shop.User) (any, error) {
		st, err := sh.Owned(r.Context(), u.ID, r.PathValue("id"))
		if err != nil {
			return nil, err
		}
		if !s.limits.allow("upload:"+u.ID, 200, time.Hour) {
			return nil, tooMany
		}
		path, err := s.saveUpload(r, "file", st.ID)
		if err == nil && path == "" {
			err = shop.Bad("Choose a photo.")
		}
		return map[string]string{"url": path}, err
	}))

	// ---- products ----
	route("GET /api/products", s.user(func(r *http.Request, u *shop.User) (any, error) {
		return sh.MyProducts(r.Context(), u.ID)
	}))
	route("GET /api/products/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id, err := pathID(r)
		if err != nil {
			return nil, err
		}
		return sh.MyProduct(r.Context(), u.ID, id)
	}))
	route("POST /api/products", s.user(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[shop.ProductInput](r)
		if err != nil {
			return nil, err
		}
		id, err := sh.CreateProduct(r.Context(), u, in)
		return map[string]int64{"id": id}, err
	}))
	route("PATCH /api/products/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id, err := pathID(r)
		if err != nil {
			return nil, err
		}
		in, err := decode[shop.ProductInput](r)
		if err != nil {
			return nil, err
		}
		old, err := sh.UpdateProduct(r.Context(), u.ID, id, in)
		if err == nil {
			s.removeUpload(old)
		}
		return nil, err
	}))
	route("DELETE /api/products/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id, err := pathID(r)
		if err != nil {
			return nil, err
		}
		image, err := sh.DeleteProduct(r.Context(), u.ID, id)
		if err == nil {
			s.removeUpload(image)
		}
		return nil, err
	}))

	// ---- seller orders, reviews, alerts ----
	route("GET /api/orders", s.user(func(r *http.Request, u *shop.User) (any, error) {
		return sh.Dashboard(r.Context(), u.ID)
	}))
	route("PATCH /api/orders/{id}", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id, err := pathID(r)
		if err != nil {
			return nil, err
		}
		in, err := decode[struct{ Status string }](r)
		if err != nil {
			return nil, err
		}
		return nil, sh.SetStatus(r.Context(), u.ID, id, in.Status)
	}))
	route("GET /api/reviews", s.user(func(r *http.Request, u *shop.User) (any, error) {
		return sh.MyReviews(r.Context(), u.ID)
	}))
	route("PUT /api/reviews/{id}/reply", s.user(func(r *http.Request, u *shop.User) (any, error) {
		id, err := pathID(r)
		if err != nil {
			return nil, err
		}
		in, err := decode[struct{ Reply string }](r)
		if err != nil {
			return nil, err
		}
		return nil, sh.Reply(r.Context(), u.ID, id, in.Reply)
	}))
	route("GET /api/notifications", s.user(func(r *http.Request, u *shop.User) (any, error) {
		list, unread, err := sh.Notifications(r.Context(), u.ID)
		return map[string]any{"items": list, "unread": unread}, err
	}))
	route("POST /api/notifications/read", s.user(func(r *http.Request, u *shop.User) (any, error) {
		return nil, sh.MarkRead(r.Context(), u.ID)
	}))

	// ---- billing ----
	route("GET /api/billing/payments", s.user(func(r *http.Request, u *shop.User) (any, error) {
		return sh.Payments(r.Context(), u.ID)
	}))
	route("POST /api/billing/checkout", s.user(func(r *http.Request, u *shop.User) (any, error) {
		if s.pay == nil {
			return nil, &shop.Error{Status: 503, Code: "payments_off", Message: "Payments aren’t set up yet."}
		}
		in, err := decode[struct {
			Plan   string
			Months int
		}](r)
		if err != nil {
			return nil, err
		}
		if !s.limits.allow("checkout:"+u.ID, 20, time.Hour) {
			return nil, tooMany
		}
		link, err := sh.StartPayment(r.Context(), s.pay, u, in.Plan, in.Months)
		return map[string]string{"checkout_url": link}, err
	}))

	// ---- buyers ----
	route("GET /api/public/stores/{slug}", s.publicStore)
	// just enough to draw the store's loading screen before the page is ready
	route("GET /api/public/stores/{slug}/brand", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		st, err := sh.Public(r.Context(), r.PathValue("slug"))
		if err != nil {
			return nil, err
		}
		return map[string]any{
			"name": st.Name, "slug": st.Slug, "plan": st.Plan, "logo_url": st.LogoURL,
			"brand_color": st.BrandColor, "loader": st.Theme.Loader,
		}, nil
	}))
	route("POST /api/public/stores/{slug}/orders", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		in, err := decode[shop.NewOrder](r)
		if err != nil {
			return nil, err
		}
		in.Slug = r.PathValue("slug")
		if !s.perIP("order", s.ip(r), 20) ||
			!s.limits.allow("order:"+shop.Phone(in.Phone), 8, time.Hour) ||
			!s.limits.allow("store-orders:"+in.Slug, 200, time.Hour) {
			return nil, tooMany
		}
		number, ref, err := sh.PlaceOrder(r.Context(), in)
		return map[string]any{"number": number, "ref": ref}, err
	}))
	route("GET /api/public/orders/{ref}", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		return sh.Order(r.Context(), r.PathValue("ref"))
	}))
	route("POST /api/public/orders/{ref}/confirm", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		return nil, sh.ConfirmDelivery(r.Context(), r.PathValue("ref"))
	}))
	route("POST /api/public/orders/{ref}/review", s.json(func(w http.ResponseWriter, r *http.Request) (any, error) {
		ref := r.PathValue("ref")
		// check the order before accepting a file from a stranger
		o, err := sh.Order(r.Context(), ref)
		if err != nil {
			return nil, err
		}
		if o.ConfirmedAt == nil || o.Review != nil {
			return nil, &shop.Error{Status: 409, Code: "not_allowed", Message: "This order can’t be reviewed."}
		}
		photo, err := s.saveUpload(r, "photo", o.Store.ID)
		if err != nil {
			return nil, err
		}
		rating, _ := strconv.Atoi(r.FormValue("rating"))
		err = sh.SubmitReview(r.Context(), ref, rating, r.FormValue("text"), photo)
		if err != nil {
			s.removeUpload(photo)
		}
		return nil, err
	}))
}

func (s *Server) forget() {
	s.mu.Lock()
	clear(s.cache)
	s.mu.Unlock()
}

// publicStore is the busiest read, so its answer is kept for a few seconds.
func (s *Server) publicStore(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	s.mu.Lock()
	hit, ok := s.cache[slug]
	s.mu.Unlock()

	if !ok || time.Now().After(hit.until) {
		body, err := s.loadStore(r.Context(), slug)
		if err != nil {
			respondError(w, r, err)
			return
		}
		hit = cached{body, time.Now().Add(cacheTTL)}
		s.mu.Lock()
		if len(s.cache) >= cacheMax {
			clear(s.cache)
		}
		s.cache[slug] = hit
		s.mu.Unlock()
	}
	// a CDN in front may serve this for a few seconds, and refresh it behind the scenes
	writeTagged(w, r, hit.body, "public, max-age=0, s-maxage=15, stale-while-revalidate=60")
}

func (s *Server) loadStore(ctx context.Context, slug string) ([]byte, error) {
	st, err := s.shop.Public(ctx, slug)
	if err != nil {
		return nil, err
	}
	out := map[string]any{"store": st, "products": []shop.Product{}, "reviews": []shop.Review{}, "stats": shop.Stats{}}
	if st.Active {
		if out["products"], err = s.shop.Shelf(ctx, st); err != nil {
			return nil, err
		}
		if out["reviews"], err = s.shop.StoreReviews(ctx, st.ID); err != nil {
			return nil, err
		}
		if out["stats"], err = s.shop.Stats(ctx, st.ID); err != nil {
			return nil, err
		}
	}
	return json.Marshal(out)
}

// bachsHook applies a payment only after proving Bachs sent it.
func (s *Server) bachsHook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if !bachs.Verify(s.cfg.BachsWebhookSecret, r.Header.Get("X-Bachs-Signature-V2"), body, time.Now()) {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	var event bachs.Event
	if err := json.Unmarshal(body, &event); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if err := s.shop.PaymentEvent(r.Context(), event); err != nil {
		slog.Error("payment event failed", "id", event.ID, "err", err)
		w.WriteHeader(http.StatusInternalServerError) // Bachs will retry
		return
	}
	s.forget()
	w.WriteHeader(http.StatusOK)
}
