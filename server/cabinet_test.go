package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type cabClient struct {
	t   *testing.T
	mux *http.ServeMux
}

func (c cabClient) call(method, url, code string, body any) (int, map[string]any, []byte) {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, url, &buf)
	if code != "" {
		req.Header.Set("X-Role-Code", code)
	}
	rec := httptest.NewRecorder()
	c.mux.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out, rec.Body.Bytes()
}

const (
	dispatchCode = "dispatch-code-1-long-enough"
	gateCode     = "gate-code-12345-long-enough"
	ebreCode     = "ebre-code-12345-long-enough"
	agriCode     = "agri-code-12345-long-enough"
)

func newTestCabinet(t *testing.T, clock *time.Time) (cabClient, *cabinet, string) {
	path := filepath.Join(t.TempDir(), "cabinet.json")
	cab, err := newCabinet(path, parseCodes(dispatchCode, gateCode, "ebre:"+ebreCode+",agri:"+agriCode), "https://ivangrigin.github.io",
		func() time.Time { return *clock })
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	cab.routes(mux)
	return cabClient{t, mux}, cab, path
}

func TestCabinetRolesBookingGateAndExport(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 10, 0, 0, time.UTC)
	c, cab, path := newTestCabinet(t, &now)
	hour := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)

	if code, _, _ := c.call("GET", "/api/cab/visits", "", nil); code != 401 {
		t.Fatalf("anonymous: %d", code)
	}
	// One-time registration: driver and vehicle documents are checked automatically.
	exp := hour.AddDate(1, 0, 0)
	_, drv, _ := c.call("POST", "/api/cab/register/driver", ebreCode, map[string]any{"name": "Marta R.", "docType": "dni", "docNumber": "12345678Z", "licence": "ce", "licenceExpiry": exp, "lang": "es"})
	if drv["status"] != "pending" || drv["docLast4"] != "678Z" || strings.Contains(fmtJSON(drv), "12345678Z") {
		t.Fatalf("driver: %v", drv)
	}
	_, expired, _ := c.call("POST", "/api/cab/register/driver", ebreCode, map[string]any{"name": "Old L.", "docType": "DNI", "docNumber": "87654321X", "licence": "CE", "licenceExpiry": hour.AddDate(0, 0, -1)})
	if expired["status"] != "rejected" {
		t.Fatalf("expired licence accepted: %v", expired)
	}
	_, tip, _ := c.call("POST", "/api/cab/register/vehicle", ebreCode, map[string]any{"plate": "1234-abc", "trailer": "r-77", "body": "tipper", "itvExpiry": exp, "insuranceExpiry": exp})
	_, tank, _ := c.call("POST", "/api/cab/register/vehicle", ebreCode, map[string]any{"plate": "2222-TTT", "body": "tanker", "itvExpiry": exp, "insuranceExpiry": exp, "adr": true})
	if tip["status"] != "pending" || tank["status"] != "pending" {
		t.Fatalf("vehicles must wait for the port: %v %v", tip, tank)
	}
	// Another company cannot register the same tractor plate.
	if code, out, _ := c.call("POST", "/api/cab/register/vehicle", agriCode, map[string]any{"plate": "1234ABC", "body": "tipper", "itvExpiry": exp, "insuranceExpiry": exp}); code != 409 || out["error"] != "conflict" {
		t.Fatalf("duplicate plate: %d %v", code, out)
	}
	book := func(code string, vehicle, driver any, cargo, terminal string, from time.Time) (int, map[string]any) {
		status, out, _ := c.call("POST", "/api/cab/visits", code, map[string]any{"driver": driver, "vehicle": vehicle, "cargo": cargo, "terminal": terminal, "from": from, "sea": "SEA-1"})
		return status, out
	}
	if code, out := book(ebreCode, tip["id"], drv["id"], "grain", "navarra", hour); code != 409 || out["error"] != "driver documents" {
		t.Fatalf("unapproved driver booked: %d %v", code, out)
	}
	approve := func(kind string, id any) {
		if code, out, _ := c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{kind: id, "status": "approved"}); code != 200 || out["status"] != "verified" {
			t.Fatalf("approve %s: %d %v", kind, code, out)
		}
	}
	approve("driver", drv["id"])
	approve("vehicle", tip["id"])
	approve("vehicle", tank["id"])
	if code, _, _ := c.call("POST", "/api/cab/register/approve", ebreCode, map[string]any{"driver": drv["id"], "status": "approved"}); code != 404 {
		t.Fatalf("carrier self-approval of driver: %d", code)
	}
	// Cargo rules: vegetable oil only at Moll de Castella and only in a tanker; grain needs a tipper.
	if code, _ := book(ebreCode, tank["id"], drv["id"], "oil", "navarra", hour); code != 409 {
		t.Fatalf("oil at navarra: %d", code)
	}
	if code, out := book(ebreCode, tip["id"], drv["id"], "oil", "central", hour); code != 409 || out["error"] != "vehicle body does not suit cargo" {
		t.Fatalf("oil in tipper: %d %v", code, out)
	}
	if code, out := book(ebreCode, tip["id"], expired["id"], "grain", "navarra", hour); code != 409 || out["error"] != "driver documents" {
		t.Fatalf("expired driver: %d %v", code, out)
	}
	if code, _ := book(agriCode, tip["id"], drv["id"], "grain", "navarra", hour); code != 409 {
		t.Fatalf("foreign vehicle: %d", code)
	}
	if code, _ := book(gateCode, tip["id"], drv["id"], "grain", "navarra", hour); code != 401 {
		t.Fatalf("gate booking: %d", code)
	}
	code, v := book(ebreCode, tip["id"], drv["id"], "grain", "navarra", hour)
	if code != 201 || v["plate"] != "1234ABC" || v["status"] != "booked" || v["body"] != "tipper" {
		t.Fatalf("book: %d %v", code, v)
	}
	id := v["id"].(string)

	// Separation: the other carrier cannot see or act on it; only the dispatcher moves slots.
	_, _, raw := c.call("GET", "/api/cab/visits", agriCode, nil)
	if strings.Contains(string(raw), id) {
		t.Fatal("other carrier sees the visit")
	}
	if code, _, _ := c.call("POST", "/api/cab/visits/"+id+"/accredit", agriCode, map[string]any{"induction": true}); code != 404 {
		t.Fatalf("foreign accredit: %d", code)
	}
	if code, _, _ := c.call("POST", "/api/cab/visits/"+id+"/move", ebreCode, map[string]any{"from": hour.Add(time.Hour)}); code != 409 {
		t.Fatalf("carrier move: %d", code)
	}

	// Gate before accreditation, then accredit, then too early, then admit, exit.
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "1234ABC", "direction": "in"}); g["decision"] != "NOT_ACCREDITED" {
		t.Fatalf("not accredited: %v", g["decision"])
	}
	if code, _, _ := c.call("POST", "/api/cab/visits/"+id+"/accredit", ebreCode, map[string]any{"induction": false}); code != 409 {
		t.Fatalf("accredit without induction: %d", code)
	}
	_, v, _ = c.call("POST", "/api/cab/visits/"+id+"/accredit", ebreCode, map[string]any{"induction": true})
	pass := v["pass"].(string)
	if v["status"] != "accredited" || len(v["check"].(string)) != 6 {
		t.Fatalf("accredit: %v", v)
	}
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "1234 abc", "direction": "in"}); g["decision"] != "EARLY" || g["minutes"].(float64) < 20 {
		t.Fatalf("early: %v %v", g["decision"], g["minutes"])
	}
	now = hour.Add(10 * time.Minute)
	if code, _, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"token": pass, "direction": "in"}); code != 400 {
		t.Fatalf("token without plate: %d", code)
	}
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"token": pass, "plate": "9999ZZZ", "direction": "in"}); g["decision"] != "WRONG_PLATE" {
		t.Fatalf("shared pass on another truck: %v", g["decision"])
	}
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"token": pass, "plate": "1234ABC", "direction": "in"}); g["decision"] != "ADMIT" ||
		g["driver"].(map[string]any)["docLast4"] != "678Z" || g["company"] != "Transports Ebre SL (demo)" {
		t.Fatalf("admit: %v %v %v", g["decision"], g["driver"], g["company"])
	}
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "1234ABC", "direction": "in"}); g["decision"] != "ALREADY_INSIDE" {
		t.Fatalf("again: %v", g["decision"])
	}
	now = hour.Add(50 * time.Minute)
	if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "1234ABC", "direction": "out"}); g["decision"] != "EXIT" ||
		g["visit"].(map[string]any)["receipt"].(map[string]any)["minutes"].(float64) != 40 {
		t.Fatalf("exit receipt: %v %v", g["decision"], g["visit"])
	}
	_, _, stats := c.call("GET", "/api/cab/stats", ebreCode, nil)
	if !strings.Contains(string(stats), `"carrier":"ebre"`) || strings.Contains(string(stats), `"carrier":"agri"`) || !strings.Contains(string(stats), `"onTime":1`) {
		t.Fatalf("stats: %s", stats)
	}
	if code, _, _ := c.call("GET", "/api/cab/events?format=csv", gateCode, nil); code != 401 {
		t.Fatalf("gate csv: %d", code)
	}
	_, _, csvBody := c.call("GET", "/api/cab/events?format=csv&day=2026-12-17", dispatchCode, nil)
	lines := strings.Split(strings.TrimSpace(string(csvBody)), "\n")
	if lines[0] != "timestamp,access,direction,vehicle" || len(lines) != 3 || !strings.Contains(lines[1], ",Eix Transversal,in,truck") {
		t.Fatalf("csv: %q", csvBody)
	}

	// Capacity: a dispatcher limit of zero blocks new bookings in that hour.
	next := hour.Add(2 * time.Hour)
	if code, _, _ := c.call("POST", "/api/cab/capacity", dispatchCode, map[string]any{"terminal": "central", "hour": next, "capacity": 0}); code != 200 {
		t.Fatalf("capacity: %d", code)
	}
	_, adrv, _ := c.call("POST", "/api/cab/register/driver", agriCode, map[string]any{"name": "Luc D.", "docType": "PASSPORT", "docNumber": "FR1234567", "licence": "CE", "licenceExpiry": exp, "lang": "fr"})
	_, reefer, _ := c.call("POST", "/api/cab/register/vehicle", agriCode, map[string]any{"plate": "9999XYZ", "body": "reefer", "itvExpiry": exp, "insuranceExpiry": exp})
	_, atip, _ := c.call("POST", "/api/cab/register/vehicle", agriCode, map[string]any{"plate": "5555KKK", "body": "tipper", "itvExpiry": exp, "insuranceExpiry": exp})
	approve("driver", adrv["id"])
	approve("vehicle", reefer["id"])
	approve("vehicle", atip["id"])
	if code, out := book(agriCode, reefer["id"], adrv["id"], "chilled", "central", next); code != 409 || out["error"] != "slot full" {
		t.Fatalf("full: %d %v", code, out)
	}

	// Move with a message to the carrier; the pass is re-signed for the new window.
	_, b := book(agriCode, atip["id"], adrv["id"], "meal", "central", hour.Add(3*time.Hour))
	_, b, _ = c.call("POST", "/api/cab/visits/"+b["id"].(string)+"/accredit", agriCode, map[string]any{"induction": true})
	oldPass := b["pass"].(string)
	_, moved, _ := c.call("POST", "/api/cab/visits/"+b["id"].(string)+"/move", dispatchCode, map[string]any{"from": hour.Add(4 * time.Hour), "note": "berth busy"})
	if moved["pass"] == oldPass || moved["pass"] == "" {
		t.Fatal("pass not re-signed")
	}
	_, _, msgs := c.call("GET", "/api/cab/messages", agriCode, nil)
	_, _, msgsOther := c.call("GET", "/api/cab/messages", ebreCode, nil)
	if !strings.Contains(string(msgs), "berth busy") || strings.Contains(string(msgsOther), "berth busy") {
		t.Fatalf("messages: %s | %s", msgs, msgsOther)
	}

	// No-show after the window plus grace.
	now = hour.Add(6 * time.Hour)
	_, _, all := c.call("GET", "/api/cab/visits", dispatchCode, nil)
	if !strings.Contains(string(all), `"status":"noshow"`) {
		t.Fatal("no-show not marked")
	}

	// State survives a restart with the same signing key.
	reload, err := newCabinet(path, cab.codes, "", func() time.Time { return now })
	if err != nil || reload.publicJWK()["x"] != cab.publicJWK()["x"] || len(reload.st.Visits) != len(cab.st.Visits) {
		t.Fatalf("reload: %v", err)
	}

	// Cross-language: docs/pass.js verifies the Go signature offline.
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("node not installed")
	}
	jwk, _ := json.Marshal(cab.publicJWK())
	script := `const P=require(process.argv[1]);P.verify(process.argv[2],JSON.parse(process.argv[3]),{plate:'1234ABC',gate:'Eix Transversal',now:new Date('2026-12-17T10:05:00Z')}).then(async r=>{const c=await P.checkCode(process.argv[2]);console.log(r.code+' '+c);});`
	abs, _ := filepath.Abs("../docs/pass.js")
	out, err := exec.Command(node, "-e", script, abs, pass, string(jwk)).CombinedOutput()
	if err != nil {
		t.Fatalf("node: %v %s", err, out)
	}
	if got := strings.TrimSpace(string(out)); got != "VALID "+checkCode(pass) {
		t.Fatalf("pass.js says %q", got)
	}
}

func fmtJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func TestCabinetCompanyApproval(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC)
	c, _, _ := newTestCabinet(t, &now)
	if _, co, _ := c.call("POST", "/api/cab/register/company", ebreCode, map[string]any{"name": "Transports Ebre SL", "vat": "ESB12345678", "country": "es"}); co["status"] != "pending" {
		t.Fatalf("company: %v", co)
	}
	_, reg, _ := c.call("GET", "/api/cab/register", ebreCode, nil)
	d := reg["drivers"].([]any)[0].(map[string]any)
	v := reg["vehicles"].([]any)[0].(map[string]any)
	cargo := map[string]string{"tipper": "grain", "tanker": "oil", "reefer": "chilled", "curtain": "standard", "van": "urgent"}[v["body"].(string)]
	if code, out, _ := c.call("POST", "/api/cab/visits", ebreCode, map[string]any{"driver": d["id"], "vehicle": v["id"], "cargo": cargo, "terminal": "central", "from": now.Add(2 * time.Hour)}); code != 409 || out["error"] != "company not approved" {
		t.Fatalf("pending company booked: %d %v", code, out)
	}
	if code, _, _ := c.call("POST", "/api/cab/register/approve", ebreCode, map[string]any{"company": "ebre", "status": "approved"}); code != 404 {
		t.Fatalf("carrier self-approval: %d", code)
	}
	c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{"company": "ebre", "status": "approved"})
	if code, out, _ := c.call("POST", "/api/cab/visits", ebreCode, map[string]any{"driver": d["id"], "vehicle": v["id"], "cargo": cargo, "terminal": "central", "from": now.Add(2 * time.Hour)}); code != 201 {
		t.Fatalf("approved company: %d %v", code, out)
	}
}

func TestCabinetBruteForceAndProxyTrust(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC)
	c, _, _ := newTestCabinet(t, &now)
	for i := 0; i < failLimit; i++ {
		if code, _, _ := c.call("GET", "/api/cab/me", fmt.Sprintf("guess-%02d-xxxxxxxxxxxxxxxx", i), nil); code != 401 {
			t.Fatalf("guess %d: %d", i, code)
		}
	}
	// Even the right code is refused while the client is blocked.
	if code, _, _ := c.call("GET", "/api/cab/me", dispatchCode, nil); code != 429 {
		t.Fatalf("blocked client: %d", code)
	}
	now = now.Add(failWindow + time.Minute)
	if code, _, _ := c.call("GET", "/api/cab/me", dispatchCode, nil); code != 200 {
		t.Fatalf("after the window: %d", code)
	}
	direct := httptest.NewRequest("GET", "/", nil)
	direct.RemoteAddr = "203.0.113.9:4000"
	direct.Header.Set("X-Real-IP", "198.51.100.1")
	proxied := httptest.NewRequest("GET", "/", nil)
	proxied.RemoteAddr = "172.18.0.1:4000"
	proxied.Header.Set("X-Real-IP", "198.51.100.1")
	if clientIP(direct) != "203.0.113.9" || clientIP(proxied) != "198.51.100.1" {
		t.Fatalf("proxy trust: %s %s", clientIP(direct), clientIP(proxied))
	}
}

func TestCabinetSeedAndReset(t *testing.T) {
	now := time.Date(2026, 12, 17, 5, 0, 0, 0, time.UTC)
	c, _, _ := newTestCabinet(t, &now)
	_, _, raw := c.call("GET", "/api/cab/visits", dispatchCode, nil)
	var visits []Visit
	_ = json.Unmarshal(raw, &visits)
	if len(visits) != 12 || !visits[0].Demo {
		t.Fatalf("seed: %d", len(visits))
	}
	for _, v := range visits {
		class, _ := classOf(v.Cargo)
		if !allowed(class, v.Terminal) {
			t.Fatalf("seeded %s at %s", v.Cargo, v.Terminal)
		}
	}
	if code, _, _ := c.call("POST", "/api/cab/reset", ebreCode, nil); code != 401 {
		t.Fatalf("carrier reset: %d", code)
	}
	if code, out, _ := c.call("POST", "/api/cab/reset", dispatchCode, nil); code != 200 || out["visits"].(float64) != 12 {
		t.Fatalf("reset: %d %v", code, out)
	}
}
