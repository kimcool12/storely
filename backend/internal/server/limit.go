package server

import (
	"sync"
	"time"
)

// limiter counts attempts per key in fixed windows, in memory.
type limiter struct {
	mu   sync.Mutex
	hits map[string]*window
}

type window struct {
	n     int
	until time.Time
}

func (l *limiter) get(key string, span time.Duration) *window {
	if l.hits == nil || len(l.hits) > 100_000 {
		l.hits = map[string]*window{}
	}
	w := l.hits[key]
	if w == nil || time.Now().After(w.until) {
		w = &window{until: time.Now().Add(span)}
		l.hits[key] = w
	}
	return w
}

// allow counts one attempt and reports whether it is within max.
func (l *limiter) allow(key string, max int, span time.Duration) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	w := l.get(key, span)
	w.n++
	return w.n <= max
}

// full reports whether the key has used everything, without counting.
func (l *limiter) full(key string, max int, span time.Duration) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.get(key, span).n >= max
}
