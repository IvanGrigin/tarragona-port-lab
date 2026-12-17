package main

import (
	"net"
	"net/http"
	"sync"
	"time"
)

// clientIP trusts X-Real-IP only when the request comes from the local nginx (loopback or private bridge);
// otherwise any client could pick its own address and bypass per-client limits.
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil && (ip.IsLoopback() || ip.IsPrivate()) {
		if real := r.Header.Get("X-Real-IP"); net.ParseIP(real) != nil {
			return real
		}
	}
	return host
}

// failGuard blocks a client for 15 minutes after 10 failed codes within 15 minutes.
type failGuard struct {
	mu   sync.Mutex
	hits map[string][]time.Time
}

const (
	failWindow = 15 * time.Minute
	failLimit  = 10
)

func (g *failGuard) recent(ip string, now time.Time) []time.Time {
	kept := g.hits[ip][:0]
	for _, t := range g.hits[ip] {
		if now.Sub(t) < failWindow {
			kept = append(kept, t)
		}
	}
	if len(kept) == 0 {
		delete(g.hits, ip)
		return nil
	}
	g.hits[ip] = kept
	return kept
}

func (g *failGuard) blocked(ip string, now time.Time) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.hits == nil {
		return false
	}
	return len(g.recent(ip, now)) >= failLimit
}

func (g *failGuard) failure(ip string, now time.Time) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.hits == nil {
		g.hits = map[string][]time.Time{}
	}
	if len(g.hits) > 10000 {
		clear(g.hits)
	}
	g.hits[ip] = append(g.recent(ip, now), now)
}
