package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// approachETA proxies Google Routes for four fixed origins. Clients never supply coordinates,
// results are not cached (Maps Platform terms) and a daily cap bounds the bill.
type approachETA struct {
	key, base, origin string
	staticBase        string
	cap               int
	mu                sync.Mutex
	day               string
	used              int
	client            *http.Client
}

var approachGate = [2]float64{41.11156, 1.22689}

// Same points as docs/approach-data.js: 20 km before the gate on the OSRM route.
var approachOrigins = map[string][2]float64{
	"barcelona": {41.16243, 1.40286},
	"valencia":  {41.07583, 1.01776},
	"lleida":    {41.28184, 1.22999},
	"reus":      {41.16582, 1.02856},
}

func newApproachETA(key, base, origin string) *approachETA {
	return &approachETA{key: key, base: base, staticBase: "https://maps.googleapis.com", origin: origin, cap: 300, client: &http.Client{Timeout: 8 * time.Second}}
}

func (a *approachETA) take(now time.Time) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if d := now.UTC().Format("2006-01-02"); d != a.day {
		a.day, a.used = d, 0
	}
	if a.used >= a.cap {
		return false
	}
	a.used++
	return true
}

func latLng(p [2]float64) map[string]any {
	return map[string]any{"location": map[string]any{"latLng": map[string]float64{"latitude": p[0], "longitude": p[1]}}}
}

func googleSeconds(s string) (int, bool) {
	v, err := strconv.ParseFloat(strings.TrimSuffix(s, "s"), 64)
	return int(v), err == nil && strings.HasSuffix(s, "s")
}

func (a *approachETA) routes(mux *http.ServeMux) {
	a.mapRoute(mux)
	mux.HandleFunc("GET /api/approach", func(w http.ResponseWriter, r *http.Request) {
		if a.origin != "" && r.Header.Get("Origin") == a.origin {
			w.Header().Set("Access-Control-Allow-Origin", a.origin)
			w.Header().Set("Vary", "Origin")
		}
		w.Header().Set("Cache-Control", "no-store")
		from, ok := approachOrigins[r.URL.Query().Get("id")]
		if !ok {
			http.Error(w, "unknown approach", http.StatusBadRequest)
			return
		}
		if a.key == "" {
			http.Error(w, "live traffic not configured", http.StatusServiceUnavailable)
			return
		}
		if !a.take(time.Now()) {
			http.Error(w, "daily limit reached", http.StatusTooManyRequests)
			return
		}
		body, _ := json.Marshal(map[string]any{"origin": latLng(from), "destination": latLng(approachGate),
			"travelMode": "DRIVE", "routingPreference": "TRAFFIC_AWARE"})
		req, err := http.NewRequestWithContext(r.Context(), "POST", a.base+"/directions/v2:computeRoutes", bytes.NewReader(body))
		if err != nil {
			http.Error(w, "request failed", http.StatusInternalServerError)
			return
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Goog-Api-Key", a.key)
		req.Header.Set("X-Goog-FieldMask", "routes.duration,routes.staticDuration,routes.distanceMeters")
		res, err := a.client.Do(req)
		if err != nil {
			http.Error(w, "traffic service unavailable", http.StatusBadGateway)
			return
		}
		defer res.Body.Close()
		var out struct {
			Routes []struct {
				Duration       string `json:"duration"`
				StaticDuration string `json:"staticDuration"`
				DistanceMeters int    `json:"distanceMeters"`
			} `json:"routes"`
		}
		if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&out) != nil || len(out.Routes) == 0 {
			http.Error(w, "traffic service unavailable", http.StatusBadGateway)
			return
		}
		sec, ok1 := googleSeconds(out.Routes[0].Duration)
		free, ok2 := googleSeconds(out.Routes[0].StaticDuration)
		if !ok1 || !ok2 || sec <= 0 {
			http.Error(w, "traffic service unavailable", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"seconds": sec, "staticSeconds": free,
			"meters": out.Routes[0].DistanceMeters, "at": time.Now().UTC()})
	})
}
