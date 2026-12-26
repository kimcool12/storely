package server

import (
	"net/http"
	"slices"
	"strings"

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

func (s *Server) adminRoutes(route func(string, http.HandlerFunc)) {
	route("GET /api/admin/overview", s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		return s.shop.AdminOverview(r.Context())
	}))
	route("GET /api/admin/users", s.admin(func(r *http.Request, _ *shop.User) (any, error) {
		users, err := s.shop.AdminUsers(r.Context(), r.URL.Query().Get("q"))
		return map[string]any{"users": users}, err
	}))
}
