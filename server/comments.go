package main

import (
	"crypto/subtle"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// Comment is a team note left on a page of the site.
type Comment struct {
	ID    int       `json:"id"`
	At    time.Time `json:"at"`
	Name  string    `json:"name"`
	Page  string    `json:"page"`
	Quote string    `json:"quote"`
	Text  string    `json:"text"`
	State string    `json:"state"`
	Reply string    `json:"reply"`
}

// commentBoard keeps team comments in memory and in one JSON file.
// ponytail: whole-file rewrite on each change, fine for a few hundred notes; switch to append-only if it grows.
type commentBoard struct {
	mu     sync.Mutex
	path   string
	team   string
	key    string
	origin string
	items  []Comment
	hits   map[string][]time.Time
}

const maxComments = 2000

func newCommentBoard(path, team, key, origin string) *commentBoard {
	b := &commentBoard{path: path, team: team, key: key, origin: origin, hits: map[string][]time.Time{}}
	if path != "" {
		if data, err := os.ReadFile(path); err == nil {
			_ = json.Unmarshal(data, &b.items)
		}
	}
	return b
}

func (b *commentBoard) save() error {
	if b.path == "" {
		return nil
	}
	data, err := json.Marshal(b.items)
	if err != nil {
		return err
	}
	tmp := b.path + ".tmp"
	if err := os.WriteFile(tmp, data, 0600); err != nil {
		return err
	}
	return os.Rename(tmp, b.path)
}

func (b *commentBoard) teamOK(r *http.Request) bool {
	code := r.Header.Get("X-Team-Code")
	return len(b.team) >= 8 && subtle.ConstantTimeCompare([]byte(code), []byte(b.team)) == 1
}

func (b *commentBoard) cors(w http.ResponseWriter, r *http.Request) {
	if b.origin != "" && r.Header.Get("Origin") == b.origin {
		w.Header().Set("Access-Control-Allow-Origin", b.origin)
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Team-Code, Authorization")
		w.Header().Set("Access-Control-Max-Age", "600")
	}
	w.Header().Set("Cache-Control", "no-store")
}

// allow applies a per-client limit of 12 comments per minute.
func (b *commentBoard) allow(r *http.Request, now time.Time) bool {
	client := r.Header.Get("X-Real-IP")
	if client == "" {
		client, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	recent := b.hits[client][:0]
	for _, t := range b.hits[client] {
		if now.Sub(t) < time.Minute {
			recent = append(recent, t)
		}
	}
	if len(b.hits) > 4096 {
		clear(b.hits)
	}
	if len(recent) >= 12 {
		b.hits[client] = recent
		return false
	}
	b.hits[client] = append(recent, now)
	return true
}

func clean(s string, limit int) (string, bool) {
	s = strings.TrimSpace(s)
	return s, utf8.ValidString(s) && utf8.RuneCountInString(s) <= limit
}

func (b *commentBoard) routes(mux *http.ServeMux) {
	preflight := func(w http.ResponseWriter, r *http.Request) {
		b.cors(w, r)
		w.WriteHeader(http.StatusNoContent)
	}
	mux.HandleFunc("OPTIONS /api/comments", preflight)
	mux.HandleFunc("OPTIONS /api/comments/{id}", preflight)

	mux.HandleFunc("GET /api/comments", func(w http.ResponseWriter, r *http.Request) {
		b.cors(w, r)
		if !b.teamOK(r) && !auth(r.Header.Get("Authorization"), b.key) {
			http.Error(w, "unauthorised", http.StatusUnauthorized)
			return
		}
		since, _ := strconv.Atoi(r.URL.Query().Get("since"))
		b.mu.Lock()
		out := []Comment{}
		for _, c := range b.items {
			if c.ID > since {
				out = append(out, c)
			}
		}
		b.mu.Unlock()
		if len(out) > 300 {
			out = out[len(out)-300:]
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(out)
	})

	mux.HandleFunc("POST /api/comments", func(w http.ResponseWriter, r *http.Request) {
		b.cors(w, r)
		if !b.teamOK(r) {
			http.Error(w, "unauthorised", http.StatusUnauthorized)
			return
		}
		var in Comment
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&in); err != nil {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		name, ok1 := clean(in.Name, 60)
		page, ok2 := clean(in.Page, 200)
		quote, ok3 := clean(in.Quote, 500)
		text, ok4 := clean(in.Text, 2000)
		if !ok1 || !ok2 || !ok3 || !ok4 || name == "" || text == "" {
			http.Error(w, "invalid comment", http.StatusBadRequest)
			return
		}
		now := time.Now().UTC()
		b.mu.Lock()
		defer b.mu.Unlock()
		if !b.allow(r, now) {
			http.Error(w, "too many comments", http.StatusTooManyRequests)
			return
		}
		id := 1
		if n := len(b.items); n > 0 {
			id = b.items[n-1].ID + 1
		}
		c := Comment{ID: id, At: now, Name: name, Page: page, Quote: quote, Text: text, State: "open"}
		b.items = append(b.items, c)
		if len(b.items) > maxComments {
			b.items = b.items[len(b.items)-maxComments:]
		}
		if err := b.save(); err != nil {
			b.items = b.items[:len(b.items)-1]
			http.Error(w, "storage unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(c)
	})

	// The dispatcher key, not the team code, marks a comment as handled and leaves a reply.
	mux.HandleFunc("POST /api/comments/{id}", func(w http.ResponseWriter, r *http.Request) {
		b.cors(w, r)
		if !auth(r.Header.Get("Authorization"), b.key) {
			http.Error(w, "unauthorised", http.StatusUnauthorized)
			return
		}
		id, err := strconv.Atoi(r.PathValue("id"))
		var in struct {
			State string `json:"state"`
			Reply string `json:"reply"`
		}
		if err != nil || json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10)).Decode(&in) != nil {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		reply, ok := clean(in.Reply, 2000)
		if !ok || (in.State != "open" && in.State != "done" && in.State != "declined" && in.State != "working") {
			http.Error(w, "invalid update", http.StatusBadRequest)
			return
		}
		b.mu.Lock()
		defer b.mu.Unlock()
		for i := range b.items {
			if b.items[i].ID == id {
				old := b.items[i]
				b.items[i].State, b.items[i].Reply = in.State, reply
				if err := b.save(); err != nil {
					b.items[i] = old
					http.Error(w, "storage unavailable", http.StatusServiceUnavailable)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(b.items[i])
				return
			}
		}
		http.NotFound(w, r)
	})
}
