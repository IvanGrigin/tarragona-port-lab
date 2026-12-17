package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestCabinetOpenDemo(t *testing.T) {
	c, err := newCabinet("", map[string]role{}, "", time.Now)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	c.routes(mux)
	call := func(method, path, code string, want int) {
		t.Helper()
		req := httptest.NewRequest(method, "/api/cab/"+path, nil)
		req.Header.Set("X-Role-Code", code)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s %s as %s: got %d want %d: %s", method, path, code, rec.Code, want, rec.Body)
		}
	}
	t.Setenv("PORTLAB_OPEN_DEMO", "")
	call("GET", "me", "demo-gate", 401)
	t.Setenv("PORTLAB_OPEN_DEMO", "1")
	call("GET", "me", "demo-gate", 200)
	call("GET", "events", "demo-dispatcher", 200)
	call("GET", "events", "demo-carrier", 401)
	call("POST", "reset", "demo-dispatcher", 403)
}
