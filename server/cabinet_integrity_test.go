package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestCabinetWeightAndSeal(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 50, 0, 0, time.UTC)
	c, cab, _ := newTestCabinet(t, &now)
	hour := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	exp := hour.AddDate(1, 0, 0)
	_, d, _ := c.call("POST", "/api/cab/register/driver", ebreCode, map[string]any{"name": "Pau S.", "docType": "DNI", "docNumber": "11111111H", "licence": "CE", "licenceExpiry": exp})
	_, v, _ := c.call("POST", "/api/cab/register/vehicle", ebreCode, map[string]any{"plate": "7777OIL", "trailer": "T1", "body": "tanker", "itvExpiry": exp, "insuranceExpiry": exp})
	c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{"driver": d["id"], "status": "approved"})
	c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{"vehicle": v["id"], "status": "approved"})
	_, b, _ := c.call("POST", "/api/cab/visits", ebreCode, map[string]any{"driver": d["id"], "vehicle": v["id"], "cargo": "oil", "terminal": "central", "from": hour, "netKg": 24000, "seal": "ab-12345"})
	if b["sealed"] != true || strings.Contains(fmtJSON(b), "AB12345") {
		t.Fatalf("seal must be stored hashed: %v", b)
	}
	c.call("POST", "/api/cab/visits/"+b["id"].(string)+"/accredit", ebreCode, map[string]any{"induction": true})
	gate := func(gross int, seal string) any {
		t.Helper()
		_, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "7777OIL", "direction": "in", "docLast4": "111H", "trailer": "T1", "grossKg": gross, "seal": seal})
		return g["decision"]
	}
	if got := gate(0, ""); got != "CHECK_DOCUMENT" {
		t.Fatalf("weight and seal must be asked for: %v", got)
	}
	if got := gate(39500, "AB99999"); got != "SEAL_MISMATCH" {
		t.Fatalf("wrong seal: %v", got)
	}
	if got := gate(46000, "AB12345"); got != "WEIGHT_MISMATCH" {
		t.Fatalf("overweight: %v", got)
	}
	if got := gate(39900, "AB12345"); got != "ADMIT" {
		t.Fatalf("matching truck: %v", got)
	}
	if ok, n := chainIntact(cab.st.Events); !ok || n < 3 {
		t.Fatalf("chain: %v %d", ok, n)
	}
	if _, a, _ := c.call("GET", "/api/cab/audit", dispatchCode, nil); a["intact"] != true {
		t.Fatalf("audit: %v", a)
	}
	cab.st.Events[1].Decision = "ADMIT"
	if _, a, _ := c.call("GET", "/api/cab/audit", dispatchCode, nil); a["intact"] != false {
		t.Fatal("edited gate event not detected")
	}
}

func TestCabinetDataEncryptedAtRest(t *testing.T) {
	path := filepath.Join(t.TempDir(), "cabinet.json")
	t.Setenv("PORTLAB_CABINET_KEY", "")
	plain, err := newCabinet(path, nil, "", time.Now)
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("PORTLAB_CABINET_KEY", "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8")
	if _, err := newCabinet(path, nil, "", time.Now); err != nil {
		t.Fatalf("plain file must migrate: %v", err)
	}
	data, _ := os.ReadFile(path)
	if !strings.HasPrefix(string(data), "PLENC1:") || strings.Contains(string(data), plain.st.Drivers[0].Name) {
		t.Fatal("data file is not encrypted")
	}
	again, err := newCabinet(path, nil, "", time.Now)
	if err != nil || len(again.st.Visits) != len(plain.st.Visits) {
		t.Fatalf("encrypted file does not load: %v", err)
	}
	t.Setenv("PORTLAB_CABINET_KEY", "")
	if _, err := newCabinet(path, nil, "", time.Now); err == nil {
		t.Fatal("encrypted data opened without the key")
	}
}
