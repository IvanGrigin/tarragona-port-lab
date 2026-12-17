package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestConnectSandbox(t *testing.T) {
	c := newConnectAPI("")
	mux := http.NewServeMux()
	c.routes(mux)
	token := "sandbox-one-000000"
	call := func(method, path, body string, want int) map[string]any {
		t.Helper()
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(method, "/api/v1/"+path, strings.NewReader(body))
		req.Header.Set("X-Sandbox", token)
		mux.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s %s: got %d want %d: %s", method, path, rec.Code, want, rec.Body)
		}
		out := map[string]any{}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return out
	}
	call("PUT", "capacity", `{"terminal":"navarra","trucks_per_hour":1}`, 200)
	visit := `{"company":"Demo SL","plate":"1234 klm","terminal":"navarra","cargo":"maize","slot":"10:00"}`
	id := call("POST", "visits", visit, 201)["id"].(string)
	call("POST", "visits", visit, 409)
	if call("POST", "gate/check", `{"plate":"9999ZZZ"}`, 200)["open"] != false {
		t.Fatal("unknown plate admitted")
	}
	call("POST", "events", `{"visit":"`+id+`","type":"departed"}`, 409)
	call("POST", "events", `{"visit":"`+id+`","type":"approaching","eta":"10:05"}`, 200)
	if call("POST", "gate/check", `{"plate":"1234-KLM"}`, 200)["open"] != true {
		t.Fatal("authorised plate refused")
	}
	if call("POST", "gate/check", `{"plate":"1234-KLM"}`, 200)["open"] != false {
		t.Fatal("same visit admitted twice")
	}
	call("POST", "events", `{"visit":"`+id+`","type":"loading_start"}`, 200)
	if call("POST", "events", `{"visit":"`+id+`","type":"departed"}`, 200)["state"] != "departed" {
		t.Fatal("journey did not finish")
	}
	call("GET", "visits/"+id, "", 200)
	call("GET", "forecast", "", 200)
	call("GET", "slots?terminal=moon", "", 400)
	call("PUT", "capacity", `{"terminal":"arago","trucks_per_hour":500}`, 200)
	for i := 0; i < connectMaxVisits+5; i++ {
		call("POST", "visits", `{"plate":"A1","terminal":"arago","slot":"08:00"}`, map[bool]int{true: 201, false: 409}[c.box(token).booked("arago", "08:00") < 500])
	}
	if n := len(c.box(token).visits); n > connectMaxVisits {
		t.Fatalf("store grew to %d", n)
	}

	token = ""
	call("GET", "forecast", "", 401)
	token = "sandbox-two-000000"
	call("PUT", "capacity", `{"terminal":"navarra","trucks_per_hour":0}`, 200)
	call("POST", "visits", visit, 409)
	token = "sandbox-three-0000"
	mine := call("POST", "visits", visit, 201)["id"].(string)
	token = "sandbox-four-00000"
	call("GET", "visits/"+mine, "", 404)
	if call("POST", "gate/check", `{"plate":"1234-KLM"}`, 200)["open"] != false {
		t.Fatal("visit from another sandbox opened the gate")
	}
	for i := 0; i < connectMaxSandboxes+5; i++ {
		c.box(strings.Repeat("x", 16) + string(rune('A'+i%26)) + strings.Repeat("y", i/26))
	}
	if len(c.boxes) > connectMaxSandboxes {
		t.Fatalf("sandboxes grew to %d", len(c.boxes))
	}
}
