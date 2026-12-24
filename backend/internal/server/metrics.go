package server

import (
	"slices"
	"sync"
	"time"
)

// timings keeps the latest durations per route, enough for honest percentiles.
type timings struct {
	mu     sync.Mutex
	routes map[string]*ring
}

type ring struct {
	values [4096]time.Duration
	n      int
}

type Stat struct {
	Count int     `json:"count"`
	P50   float64 `json:"p50_ms"`
	P99   float64 `json:"p99_ms"`
}

func (t *timings) add(route string, d time.Duration) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.routes == nil {
		t.routes = map[string]*ring{}
	}
	r := t.routes[route]
	if r == nil {
		r = &ring{}
		t.routes[route] = r
	}
	r.values[r.n%len(r.values)] = d
	r.n++
}

func (t *timings) snapshot() map[string]Stat {
	t.mu.Lock()
	defer t.mu.Unlock()
	out := map[string]Stat{}
	for route, r := range t.routes {
		v := slices.Clone(r.values[:min(r.n, len(r.values))])
		slices.Sort(v)
		at := func(p int) float64 {
			return float64(v[min(len(v)*p/100, len(v)-1)].Microseconds()) / 1000
		}
		out[route] = Stat{Count: r.n, P50: at(50), P99: at(99)}
	}
	return out
}
