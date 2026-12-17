package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDemoSandboxes(t *testing.T) {
	t.Setenv("PORTLAB_OPEN_DEMO", "1")
	clock := time.Date(2026, 12, 17, 9, 10, 0, 0, time.UTC)
	_, real, _ := newTestCabinet(t, &clock)
	realVisits := len(real.st.Visits)
	mux := http.NewServeMux()
	router := newDemoRouter(real)
	router.routes(mux)
	call := func(method, path, code, box string, body string) (int, []byte) {
		t.Helper()
		req := httptest.NewRequest(method, "/api/cab/"+path, strings.NewReader(body))
		if code != "" {
			req.Header.Set("X-Role-Code", code)
		}
		if box != "" {
			req.Header.Set("X-Demo-Box", box)
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		return rec.Code, rec.Body.Bytes()
	}
	visits := func(code, box string) []map[string]any {
		t.Helper()
		_, b := call("GET", "visits?day=2026-12-17", code, box, "")
		var v []map[string]any
		if err := json.Unmarshal(b, &v); err != nil {
			t.Fatalf("visits: %s", b)
		}
		return v
	}
	status := func(list []map[string]any, id string) any {
		for _, v := range list {
			if v["id"] == id {
				return v["status"]
			}
		}
		return nil
	}
	a, b := "sandbox-aaaaaaaaaaaa", "sandbox-bbbbbbbbbbbb"
	va := visits("demo-dispatcher", a)
	id := ""
	for _, v := range va {
		if v["status"] == "booked" || v["status"] == "accredited" {
			id = v["id"].(string)
			break
		}
	}
	if id == "" {
		t.Fatalf("a sandbox starts with the synthetic demo day: %v", va)
	}
	// Cancel one visit in sandbox A: B and the real data do not see it.
	if code, body := call("POST", "visits/"+id+"/cancel", "demo-dispatcher", a, `{"note":"test"}`); code != 200 {
		t.Fatalf("cancel in a: %d %s", code, body)
	}
	if status(visits("demo-dispatcher", a), id) != "cancelled" || status(visits("demo-dispatcher", b), id) == "cancelled" {
		t.Fatal("sandboxes must be isolated")
	}
	if len(real.st.Visits) != realVisits {
		t.Fatal("demo visitors must not touch the real data")
	}
	for _, v := range real.st.Visits {
		if v.Status == "cancelled" {
			t.Fatal("demo cancel reached the real data")
		}
	}
	// Real codes keep reaching the real data even with a box id; an invalid box id is refused for demo codes.
	if code, _ := call("GET", "visits", dispatchCode, a, ""); code != 200 {
		t.Fatalf("real code: %d", code)
	}
	if code, _ := call("GET", "visits", "demo-dispatcher", "short", ""); code != 400 {
		t.Fatalf("bad box: %d", code)
	}
	// Preflight for any account path, /config included, carries the CORS headers for the site.
	pre := httptest.NewRequest("OPTIONS", "/api/cab/config", nil)
	pre.Header.Set("Origin", "https://ivangrigin.github.io")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, pre)
	if rec.Code != 204 || !strings.Contains(rec.Header().Get("Access-Control-Allow-Headers"), "X-Demo-Box") {
		t.Fatalf("preflight: %d %v", rec.Code, rec.Header())
	}
	// Reset is allowed inside a sandbox and restores it.
	if code, body := call("POST", "reset", "demo-dispatcher", a, ""); code != 200 {
		t.Fatalf("reset in sandbox: %d %s", code, body)
	}
	if status(visits("demo-dispatcher", a), id) == "cancelled" {
		t.Fatal("reset must restore the demo day")
	}

	// Terminal: loading start and finish only on a truck inside; nothing else is allowed to it.
	sb, err := router.box("sandbox-cccccccccccc")
	if err != nil {
		t.Fatal(err)
	}
	var in *Visit
	for _, v := range sb.cab.st.Visits {
		if v.Status == "booked" || v.Status == "accredited" {
			v.Status, v.InAt = "in", clock
			in = v
			break
		}
	}
	tcall := func(action string) int {
		code, _ := call("POST", "visits/"+in.ID+"/"+action, "demo-terminal", "sandbox-cccccccccccc", "{}")
		return code
	}
	if tcall("cancel") != 403 || tcall("loadend") != 409 {
		t.Fatal("terminal may only record loading, start before finish")
	}
	if tcall("loadstart") != 200 || tcall("loadstart") != 409 || tcall("loadend") != 200 {
		t.Fatal("loading start and finish")
	}
	if in.LoadStart.IsZero() || in.LoadEnd.IsZero() {
		t.Fatal("loading times not recorded")
	}
}
