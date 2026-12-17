package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type gmPoint [2]int // latitude, longitude in 1e-5 degrees, as in Google's polyline encoding

func decodePolyline(s string) []gmPoint {
	var out []gmPoint
	var cur gmPoint
	for i, axis, v, shift := 0, 0, 0, 0; i < len(s); i++ {
		b := int(s[i]) - 63
		v |= (b & 0x1f) << shift
		shift += 5
		if b >= 0x20 {
			continue
		}
		if v&1 != 0 {
			v = ^(v >> 1)
		} else {
			v >>= 1
		}
		cur[axis] += v
		if axis == 1 {
			out = append(out, cur)
		}
		axis, v, shift = 1-axis, 0, 0
	}
	return out
}

func encodePolyline(points []gmPoint) string {
	var b strings.Builder
	var prev gmPoint
	for _, p := range points {
		for axis := 0; axis < 2; axis++ {
			v := (p[axis] - prev[axis]) << 1
			if p[axis] < prev[axis] {
				v = ^v
			}
			for v >= 0x20 {
				b.WriteByte(byte((0x20 | v&0x1f) + 63))
				v >>= 5
			}
			b.WriteByte(byte(v + 63))
		}
		prev = p
	}
	return b.String()
}

var speedColors = map[string]string{"NORMAL": "0x1e8e3eff", "SLOW": "0xf9ab00ff", "TRAFFIC_JAM": "0xd93025ff"}

// trafficPaths returns Static Maps path parameters for one approach, one per speed interval.
func (a *approachETA) trafficPaths(r *http.Request, from [2]float64) ([]string, error) {
	body, _ := json.Marshal(map[string]any{"origin": latLng(from), "destination": latLng(approachGate),
		"travelMode": "DRIVE", "routingPreference": "TRAFFIC_AWARE", "polylineQuality": "OVERVIEW",
		"extraComputations": []string{"TRAFFIC_ON_POLYLINE"}})
	req, err := http.NewRequestWithContext(r.Context(), "POST", a.base+"/directions/v2:computeRoutes", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Goog-Api-Key", a.key)
	req.Header.Set("X-Goog-FieldMask", "routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals")
	res, err := a.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("routes request failed")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("routes status %d", res.StatusCode)
	}
	var out struct {
		Routes []struct {
			Polyline struct {
				Encoded string `json:"encodedPolyline"`
			} `json:"polyline"`
			Advisory struct {
				Intervals []struct {
					Start int    `json:"startPolylinePointIndex"`
					End   int    `json:"endPolylinePointIndex"`
					Speed string `json:"speed"`
				} `json:"speedReadingIntervals"`
			} `json:"travelAdvisory"`
		} `json:"routes"`
	}
	if err := json.NewDecoder(res.Body).Decode(&out); err != nil || len(out.Routes) == 0 {
		return nil, fmt.Errorf("routes response invalid")
	}
	points := decodePolyline(out.Routes[0].Polyline.Encoded)
	if len(points) < 2 {
		return nil, fmt.Errorf("routes polyline empty")
	}
	// Grey underlay for stretches without a speed reading, then the coloured intervals on top.
	paths := []string{"color:0x5f6368aa|weight:4|enc:" + encodePolyline(points)}
	for _, iv := range out.Routes[0].Advisory.Intervals {
		color, ok := speedColors[iv.Speed]
		if !ok || iv.Start < 0 || iv.End >= len(points) || iv.End <= iv.Start {
			continue
		}
		paths = append(paths, "color:"+color+"|weight:6|enc:"+encodePolyline(points[iv.Start:iv.End+1]))
	}
	return paths, nil
}

func (a *approachETA) mapRoute(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/approach/map", func(w http.ResponseWriter, r *http.Request) {
		if a.origin != "" && r.Header.Get("Origin") == a.origin {
			w.Header().Set("Access-Control-Allow-Origin", a.origin)
			w.Header().Set("Vary", "Origin")
		}
		w.Header().Set("Cache-Control", "no-store")
		if a.key == "" {
			http.Error(w, "live traffic not configured", http.StatusServiceUnavailable)
			return
		}
		if !a.take(time.Now()) {
			http.Error(w, "daily limit reached", http.StatusTooManyRequests)
			return
		}
		q := url.Values{"size": {"640x480"}, "scale": {"2"}, "maptype": {"roadmap"}, "key": {a.key},
			"markers": {fmt.Sprintf("color:0x1a73e8|label:P|%.5f,%.5f", approachGate[0], approachGate[1])}}
		for _, id := range []string{"barcelona", "valencia", "lleida", "reus"} {
			paths, err := a.trafficPaths(r, approachOrigins[id])
			if err != nil {
				log.Printf("traffic map: %s: %v", id, err)
				http.Error(w, "traffic service unavailable", http.StatusBadGateway)
				return
			}
			q["path"] = append(q["path"], paths...)
		}
		req, err := http.NewRequestWithContext(r.Context(), "GET", a.staticBase+"/maps/api/staticmap?"+q.Encode(), nil)
		if err != nil {
			http.Error(w, "request failed", http.StatusInternalServerError)
			return
		}
		res, err := a.client.Do(req)
		if err != nil {
			// The transport error contains the URL with the key, so it is not logged.
			log.Print("traffic map: static maps request failed")
			http.Error(w, "map service unavailable", http.StatusBadGateway)
			return
		}
		defer res.Body.Close()
		if res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), "image/") {
			log.Printf("traffic map: static maps status %d", res.StatusCode)
			if res.StatusCode == http.StatusForbidden {
				http.Error(w, "Maps Static API is not enabled for this key", http.StatusFailedDependency)
				return
			}
			http.Error(w, "map service unavailable", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", res.Header.Get("Content-Type"))
		_, _ = io.Copy(w, io.LimitReader(res.Body, 4<<20))
	})
}
