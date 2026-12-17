package main

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func TestTrafficMap(t *testing.T) {
	line := []gmPoint{{4111000, 122000}, {4112000, 123000}, {4113000, 124500}, {4112500, 126000}}
	if got := decodePolyline(encodePolyline(line)); !reflect.DeepEqual(got, line) {
		t.Fatalf("polyline round trip: %v", got)
	}
	var paths []string
	status := 200
	google := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "POST" {
			enc := strings.ReplaceAll(encodePolyline(line), `\`, `\\`)
			w.Write([]byte(`{"routes":[{"polyline":{"encodedPolyline":"` + enc + `"},"travelAdvisory":{"speedReadingIntervals":[{"endPolylinePointIndex":1,"speed":"NORMAL"},{"startPolylinePointIndex":1,"endPolylinePointIndex":3,"speed":"TRAFFIC_JAM"}]}}]}`))
			return
		}
		paths = r.URL.Query()["path"]
		if status != 200 {
			http.Error(w, "denied", status)
			return
		}
		w.Header().Set("Content-Type", "image/png")
		w.Write([]byte("PNG"))
	}))
	defer google.Close()
	get := func(key string) *httptest.ResponseRecorder {
		a := newApproachETA(key, google.URL, "")
		a.staticBase = google.URL
		mux := http.NewServeMux()
		a.routes(mux)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/approach/map", nil))
		return rec
	}
	if r := get(""); r.Code != 503 {
		t.Fatalf("no key: %d", r.Code)
	}
	r := get("secret-key")
	if r.Code != 200 || r.Body.String() != "PNG" || len(paths) != 12 {
		t.Fatalf("map: %d %q paths=%d", r.Code, r.Body, len(paths))
	}
	if !strings.Contains(paths[1], "0x1e8e3eff") || !strings.Contains(paths[2], "0xd93025ff") {
		t.Fatalf("colours: %v", paths[:3])
	}
	status = 403
	if r := get("secret-key"); r.Code != 424 || strings.Contains(r.Body.String(), "secret-key") {
		t.Fatalf("disabled api: %d %s", r.Code, r.Body)
	}
}
