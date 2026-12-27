package server

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"time"

	"storely/internal/shop"
)

// admin lets through only logged-in accounts listed in ADMIN_EMAILS. Everyone
// else gets "not found". With the list empty, nobody is an admin.
func (s *Server) admin(h userHandler) http.HandlerFunc {
	return s.user(func(r *http.Request, u *shop.User) (any, error) {
		if !slices.Contains(s.cfg.AdminEmails, strings.ToLower(u.Email)) {
			return nil, shop.ErrNotFound
		}
		return h(r, u)
	})
}

// list serves a searchable admin screen under the name the page expects.
func list[T any](s *Server, name string, load func(context.Context, string) ([]T, error)) http.HandlerFunc {
	return s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		rows, err := load(r.Context(), r.URL.Query().Get("q"))
		return map[string]any{name: rows}, err
	})
}

func (s *Server) adminRoutes(route func(string, http.HandlerFunc)) {
	sh := s.shop
	route("GET /api/admin/overview", s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		return sh.AdminOverview(r.Context())
	}))
	route("GET /api/admin/users", list(s, "users", sh.AdminUsers))
	route("GET /api/admin/stores", list(s, "stores", sh.AdminStores))
	route("GET /api/admin/signups", list(s, "signups", sh.AdminSignUps))
	route("GET /api/admin/moderation", list(s, "items", sh.AdminFlagged))
	route("GET /api/admin/log", list(s, "entries", sh.AdminLog))
	route("GET /api/admin/payments", s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		return sh.AdminPayments(r.Context(), r.URL.Query().Get("q"))
	}))
	route("GET /api/admin/usage", s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		return sh.AdminUsage(r.Context())
	}))

	route("POST /api/admin/stores/{id}", s.admin(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[struct {
			Suspended bool `json:"suspended"`
		}](r)
		if err != nil {
			return nil, err
		}
		return nil, sh.SetSuspended(r.Context(), u.Email, r.PathValue("id"), in.Suspended)
	}))
	route("POST /api/admin/moderation", s.admin(func(r *http.Request, u *shop.User) (any, error) {
		in, err := decode[struct {
			Kind   string `json:"kind"`
			ID     int64  `json:"id"`
			Action string `json:"action"`
		}](r)
		if err != nil {
			return nil, err
		}
		return nil, sh.Moderate(r.Context(), u.Email, in.Kind, in.ID, in.Action)
	}))

	// What buyers send. These skip s.json, which would empty the store cache
	// on every visit.
	buyer := func(h func(*http.Request) error) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if !s.sameOrigin(r) {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			r.Body = http.MaxBytesReader(w, r.Body, 4096)
			ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
			defer cancel()
			if err := h(r.WithContext(ctx)); err != nil {
				respondError(w, r, err)
				return
			}
			respond(w, http.StatusOK, map[string]bool{"ok": true})
		}
	}
	route("POST /api/public/stores/{slug}/visit", buyer(func(r *http.Request) error {
		ip := s.ip(r)
		if ip != "" && !s.limits.allow("visit:"+ip+":"+r.PathValue("slug"), 3, time.Hour) {
			return nil // counted already
		}
		return sh.Visit(r.Context(), r.PathValue("slug"))
	}))
	route("POST /api/public/reports", buyer(func(r *http.Request) error {
		in, err := decode[struct {
			Kind   string `json:"kind"`
			ID     int64  `json:"id"`
			Reason string `json:"reason"`
		}](r)
		if err != nil {
			return err
		}
		if !s.perIP("report", s.ip(r), 10) || !s.limits.allow("reports", 300, time.Hour) {
			return tooMany
		}
		return sh.Report(r.Context(), in.Kind, in.ID, in.Reason)
	}))
}
