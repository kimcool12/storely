// Package server is the HTTP API and the webhook queues.
package server

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"hash/fnv"
	"io"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"storely/internal/bachs"
	"storely/internal/config"
	"storely/internal/shop"
	"storely/internal/storage"
	wa "storely/internal/whatsapp"
)

const (
	workers   = 16
	queueSize = 256 // per worker
	cacheTTL  = 15 * time.Second
	cacheMax  = 5000
)

type Handler interface {
	Handle(ctx context.Context, in wa.Incoming) error
}

type Server struct {
	cfg  config.Config
	shop *shop.Shop
	// where uploaded pictures go
	pictures *storage.Store
	pay      *bachs.Client // nil until a key is set
	limits   limiter
	bot      Handler
	times    timings
	queues   [workers]chan wa.Incoming
	wg       sync.WaitGroup

	mu    sync.Mutex
	cache map[string]cached
}

type cached struct {
	body  []byte
	until time.Time
}

func New(cfg config.Config, sh *shop.Shop, bot Handler) *Server {
	s := &Server{cfg: cfg, shop: sh, bot: bot, cache: map[string]cached{}}
	s.pictures = storage.New(cfg.Pictures())
	sh.Owns = s.pictures.Owns
	if cfg.BachsKey != "" {
		s.pay = bachs.New(cfg.BachsURL, cfg.BachsKey)
	}
	for i := range s.queues {
		s.queues[i] = make(chan wa.Incoming, queueSize)
		s.wg.Add(1)
		go s.work(s.queues[i])
	}
	return s
}

// Pictures is where uploads are kept; the bot saves photos there too.
func (s *Server) Pictures() *storage.Store { return s.pictures }

// Close finishes queued messages. Call it after the HTTP server has stopped.
func (s *Server) Close() {
	for _, q := range s.queues {
		close(q)
	}
	s.wg.Wait()
}

func (s *Server) work(q <-chan wa.Incoming) {
	defer s.wg.Done()
	for in := range q {
		start := time.Now()
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		fresh, err := s.shop.Claim(ctx, in.ID)
		if err == nil && fresh {
			err = s.bot.Handle(ctx, in)
		}
		if err != nil {
			slog.Error("message failed", "id", in.ID, "err", err)
		}
		cancel()
		// includes Meta's send time, so it is not held to the 20ms budget
		s.times.add("bot reply (includes Meta)", time.Since(start))
	}
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	route := func(pattern string, h http.HandlerFunc) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			h(w, r)
			s.times.add(pattern, time.Since(start))
		})
	}
	route("GET /healthz", s.health)
	route("GET /webhook", s.verify)
	route("POST /webhook", s.receive)
	route("POST /webhooks/bachs", s.bachsHook)
	s.api(route)
	s.adminRoutes(route)
	mux.Handle("GET /uploads/", s.files())
	mux.HandleFunc("GET /metrics", s.metrics)
	return mux
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), time.Second)
	defer cancel()
	if err := s.shop.DB.Ping(ctx); err != nil {
		http.Error(w, "database unreachable", http.StatusServiceUnavailable)
		return
	}
	io.WriteString(w, "ok")
}

func equal(a, b string) bool {
	return b != "" && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// verify answers Meta's one-time check when the webhook URL is saved.
func (s *Server) verify(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	if q.Get("hub.mode") != "subscribe" || !equal(q.Get("hub.verify_token"), s.cfg.VerifyToken) {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	w.Header().Set("Content-Type", "text/plain")
	io.WriteString(w, q.Get("hub.challenge"))
}

// receive checks, queues and answers at once; the work happens in the background.
func (s *Server) receive(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if !wa.ValidSignature(s.cfg.AppSecret, r.Header.Get("X-Hub-Signature-256"), body) {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	messages, err := wa.Parse(body, s.cfg.PhoneNumberID)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	for _, m := range messages {
		h := fnv.New32a()
		io.WriteString(h, m.From) // one user always lands on one worker, in order
		select {
		case s.queues[h.Sum32()%workers] <- m:
		default:
			w.WriteHeader(http.StatusServiceUnavailable) // Meta will retry
			return
		}
	}
	w.WriteHeader(http.StatusOK)
}

func (s *Server) metrics(w http.ResponseWriter, r *http.Request) {
	if !equal(r.Header.Get("Authorization"), "Bearer "+s.cfg.MetricsToken) || s.cfg.MetricsToken == "" {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(s.times.snapshot())
}
