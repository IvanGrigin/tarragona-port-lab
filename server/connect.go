package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Tarragona Connect sandbox: the proposed integration API on synthetic data.
// ponytail: in-memory, unauthenticated, one global lock. A pilot needs auth, a database and port adapters.
type connectVisit struct {
	ID       string `json:"id"`
	Company  string `json:"company"`
	Plate    string `json:"plate"`
	Terminal string `json:"terminal"`
	Cargo    string `json:"cargo"`
	Slot     string `json:"slot"`
	State    string `json:"state"`
	ETA      string `json:"eta,omitempty"`
}

type connectAPI struct {
	mu       sync.Mutex
	origin   string
	next     int
	capacity map[string]int
	visits   map[string]*connectVisit
	order    []string
}

var connectSlots = []string{"08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"}

const connectMaxVisits = 500

func newConnectAPI(origin string) *connectAPI {
	return &connectAPI{origin: origin, capacity: map[string]int{"navarra": 6, "arago": 6}, visits: map[string]*connectVisit{}}
}

func plateKey(s string) string {
	return strings.ToUpper(strings.NewReplacer(" ", "", "-", "").Replace(s))
}

func validSlot(s string) bool {
	for _, v := range connectSlots {
		if v == s {
			return true
		}
	}
	return false
}

func (c *connectAPI) booked(terminal, slot string) int {
	n := 0
	for _, v := range c.visits {
		if v.Terminal == terminal && v.Slot == slot && v.State != "departed" {
			n++
		}
	}
	return n
}

// Allowed state changes reported through POST /events.
var connectNext = map[string][2]string{
	"approaching":   {"authorised", "approaching"},
	"loading_start": {"at_gate", "loading"},
	"departed":      {"loading", "departed"},
}

func (c *connectAPI) routes(mux *http.ServeMux) {
	handle := func(pattern string, h func(w http.ResponseWriter, r *http.Request) (int, any)) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			if c.origin != "" && r.Header.Get("Origin") == c.origin {
				w.Header().Set("Access-Control-Allow-Origin", c.origin)
				w.Header().Set("Vary", "Origin")
			}
			w.Header().Set("Cache-Control", "no-store")
			r.Body = http.MaxBytesReader(w, r.Body, 4<<10)
			c.mu.Lock()
			status, body := h(w, r)
			c.mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(status)
			_ = json.NewEncoder(w).Encode(body)
		})
	}
	fail := func(status int, msg string) (int, any) { return status, map[string]string{"error": msg} }
	mux.HandleFunc("OPTIONS /api/v1/", func(w http.ResponseWriter, r *http.Request) {
		if c.origin != "" && r.Header.Get("Origin") == c.origin {
			w.Header().Set("Access-Control-Allow-Origin", c.origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		}
		w.WriteHeader(http.StatusNoContent)
	})

	handle("GET /api/v1/slots", func(w http.ResponseWriter, r *http.Request) (int, any) {
		t := r.URL.Query().Get("terminal")
		cap, ok := c.capacity[t]
		if !ok {
			return fail(400, "unknown terminal")
		}
		out := []map[string]any{}
		for _, s := range connectSlots {
			out = append(out, map[string]any{"slot": s, "free": max(0, cap-c.booked(t, s))})
		}
		return 200, map[string]any{"terminal": t, "slots": out}
	})

	handle("PUT /api/v1/capacity", func(w http.ResponseWriter, r *http.Request) (int, any) {
		var in struct {
			Terminal string `json:"terminal"`
			PerHour  int    `json:"trucks_per_hour"`
		}
		if json.NewDecoder(r.Body).Decode(&in) != nil || in.PerHour < 0 || in.PerHour > 500 {
			return fail(400, "invalid body")
		}
		if _, ok := c.capacity[in.Terminal]; !ok {
			return fail(400, "unknown terminal")
		}
		c.capacity[in.Terminal] = in.PerHour
		return 200, in
	})

	handle("POST /api/v1/visits", func(w http.ResponseWriter, r *http.Request) (int, any) {
		var in connectVisit
		if json.NewDecoder(r.Body).Decode(&in) != nil || len(in.Company) > 80 || len(in.Cargo) > 80 || len(in.Plate) > 16 || plateKey(in.Plate) == "" || !validSlot(in.Slot) {
			return fail(400, "company, plate, terminal, cargo and a valid slot are required")
		}
		cap, ok := c.capacity[in.Terminal]
		if !ok {
			return fail(400, "unknown terminal")
		}
		if c.booked(in.Terminal, in.Slot) >= cap {
			return fail(409, "slot is full")
		}
		if len(c.order) >= connectMaxVisits {
			delete(c.visits, c.order[0])
			c.order = c.order[1:]
		}
		c.next++
		v := &connectVisit{ID: fmt.Sprintf("V-%s-%04d", time.Now().UTC().Format("20060102"), c.next), Company: in.Company,
			Plate: plateKey(in.Plate), Terminal: in.Terminal, Cargo: in.Cargo, Slot: in.Slot, State: "authorised"}
		c.visits[v.ID] = v
		c.order = append(c.order, v.ID)
		return 201, *v
	})

	handle("GET /api/v1/visits/{id}", func(w http.ResponseWriter, r *http.Request) (int, any) {
		v, ok := c.visits[r.PathValue("id")]
		if !ok {
			return fail(404, "visit not found")
		}
		return 200, *v
	})

	handle("POST /api/v1/events", func(w http.ResponseWriter, r *http.Request) (int, any) {
		var in struct {
			Visit string `json:"visit"`
			Type  string `json:"type"`
			ETA   string `json:"eta"`
		}
		if json.NewDecoder(r.Body).Decode(&in) != nil || len(in.ETA) > 40 {
			return fail(400, "invalid body")
		}
		step, ok := connectNext[in.Type]
		if !ok {
			return fail(400, "unknown event type")
		}
		v, ok := c.visits[in.Visit]
		if !ok {
			return fail(404, "visit not found")
		}
		if v.State != step[0] {
			return fail(409, "event not allowed in state "+v.State)
		}
		v.State = step[1]
		if in.Type == "approaching" {
			v.ETA = in.ETA
		}
		return 200, *v
	})

	handle("POST /api/v1/gate/check", func(w http.ResponseWriter, r *http.Request) (int, any) {
		var in struct {
			Plate string `json:"plate"`
			Gate  string `json:"gate"`
		}
		if json.NewDecoder(r.Body).Decode(&in) != nil || plateKey(in.Plate) == "" {
			return fail(400, "plate is required")
		}
		for i := len(c.order) - 1; i >= 0; i-- {
			v := c.visits[c.order[i]]
			if v.Plate == plateKey(in.Plate) && (v.State == "authorised" || v.State == "approaching") {
				v.State = "at_gate"
				return 200, map[string]any{"open": true, "visit": v.ID, "terminal": v.Terminal, "slot": v.Slot}
			}
		}
		return 200, map[string]any{"open": false, "reason": "no authorised visit for this plate"}
	})

	handle("GET /api/v1/forecast", func(w http.ResponseWriter, r *http.Request) (int, any) {
		out := []map[string]any{}
		for _, s := range connectSlots {
			out = append(out, map[string]any{"slot": s, "navarra": c.booked("navarra", s), "arago": c.booked("arago", s)})
		}
		return 200, map[string]any{"expected_trucks": out}
	})
}
