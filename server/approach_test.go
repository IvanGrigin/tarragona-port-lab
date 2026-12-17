package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestApproachETA(t *testing.T) {
	calls := 0
	google := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("X-Goog-Api-Key") != "test-key" {
			http.Error(w, "no key", 403)
			return
		}
		w.Write([]byte(`{"routes":[{"duration":"1500s","staticDuration":"1100s","distanceMeters":20100}]}`))
	}))
	defer google.Close()
	get := func(a *approachETA, id string) *httptest.ResponseRecorder {
		mux := http.NewServeMux()
		a.routes(mux)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/approach?id="+id, nil))
		return rec
	}
	if r := get(newApproachETA("", google.URL, ""), "lleida"); r.Code != 503 || calls != 0 {
		t.Fatalf("no key: %d", r.Code)
	}
	a := newApproachETA("test-key", google.URL, "")
	if r := get(a, "moon"); r.Code != 400 || calls != 0 {
		t.Fatalf("unknown: %d", r.Code)
	}
	if r := get(a, "lleida"); r.Code != 200 || !strings.Contains(r.Body.String(), `"seconds":1500`) || strings.Contains(r.Body.String(), "test-key") {
		t.Fatalf("success: %d %s", r.Code, r.Body)
	}
	a.cap = 1
	if r := get(a, "reus"); r.Code != 429 || calls != 1 {
		t.Fatalf("cap: %d calls %d", r.Code, calls)
	}
}
