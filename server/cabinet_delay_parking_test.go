package main

import (
	"fmt"
	"sync"
	"testing"
	"time"
)

// visitAt books, accredits and returns one oil visit for the 10:00 window of 17.12.2026.
func visitAt(t *testing.T, c cabClient, plate, doc string) string {
	t.Helper()
	hour := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	exp := hour.AddDate(1, 0, 0)
	_, d, _ := c.call("POST", "/api/cab/register/driver", ebreCode, map[string]any{"name": "Pau " + plate, "docType": "DNI", "docNumber": doc, "licence": "CE", "licenceExpiry": exp})
	_, v, _ := c.call("POST", "/api/cab/register/vehicle", ebreCode, map[string]any{"plate": plate, "trailer": "T1", "body": "tanker", "itvExpiry": exp, "insuranceExpiry": exp, "adr": true})
	c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{"driver": d["id"], "status": "approved"})
	c.call("POST", "/api/cab/register/approve", dispatchCode, map[string]any{"vehicle": v["id"], "status": "approved"})
	code, b, _ := c.call("POST", "/api/cab/visits", ebreCode, map[string]any{"driver": d["id"], "vehicle": v["id"], "cargo": "oil", "terminal": "central", "from": hour})
	if code != 201 {
		t.Fatalf("book %s: %d %v", plate, code, b)
	}
	id := b["id"].(string)
	if code, _, _ := c.call("POST", "/api/cab/visits/"+id+"/accredit", ebreCode, map[string]any{"induction": true}); code != 200 {
		t.Fatalf("accredit %s", plate)
	}
	return id
}

func TestDelayResponsibility(t *testing.T) {
	for _, tc := range []struct{ extra, points int }{{10, 0}, {11, 5}, {35, 15}, {100, 20}} {
		if got := delayPoints(tc.extra); got != tc.points {
			t.Fatalf("delayPoints(%d) = %d, want %d", tc.extra, got, tc.points)
		}
		now := time.Date(2026, 12, 17, 9, 50, 0, 0, time.UTC)
		c, cab, _ := newTestCabinet(t, &now)
		id := visitAt(t, c, "7777OIL", "11111111H")
		if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "7777OIL", "direction": "in", "docLast4": "111H", "trailer": "T1"}); g["decision"] != "ADMIT" {
			t.Fatalf("admit: %v", g)
		}
		v := cab.find(id)
		v.LoadStart, v.LoadEnd = now.Add(10*time.Minute), now.Add(40*time.Minute)
		// Only this visit's own history: the clock also turns other seeded bookings into no-shows.
		ownRisk := func() int {
			return cab.riskOf(func(x *Visit) bool { return x.ID == id }, func(i Incident) bool { return i.Visit == id }).Risk
		}
		riskBefore := ownRisk()
		now = v.LoadEnd.Add(time.Duration(exitPathMin+tc.extra) * time.Minute)
		if _, g, _ := c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "7777OIL", "direction": "out"}); g["decision"] != "EXIT" {
			t.Fatalf("exit: %v", g)
		}
		if v.Receipt.BonusLost || pointsLost(v) != 0 {
			t.Fatal("points deducted before anybody decided")
		}
		confirm := map[string]any{"decision": "confirm", "reason": "voluntary"}
		if tc.points == 0 {
			if v.Receipt.Delay != nil {
				t.Fatal("review opened inside the grace period")
			}
			continue
		}
		if code, _, _ := c.call("POST", "/api/cab/delay/"+id, ebreCode, confirm); code != 403 {
			t.Fatalf("carrier or driver confirmed a delay: %d", code)
		}
		if code, _, _ := c.call("POST", "/api/cab/delay/"+id, gateCode, confirm); code != 401 {
			t.Fatalf("gate confirmed a delay: %d", code)
		}
		for i := 0; i < 2; i++ {
			if code, _, _ := c.call("POST", "/api/cab/delay/"+id, dispatchCode, confirm); code != 200 {
				t.Fatalf("confirm: %d", code)
			}
			if pointsLost(v) != tc.points || cab.reliability(func(x *Visit) bool { return x.ID == id }) != 100-tc.points {
				t.Fatalf("extra %d, attempt %d: lost %d, want %d", tc.extra, i, pointsLost(v), tc.points)
			}
		}
		if r := ownRisk(); r != riskBefore {
			t.Fatalf("a delay raised the inspection risk: %d > %d", r, riskBefore)
		}
		if code, _, _ := c.call("POST", "/api/cab/delay/"+id, ebreCode, map[string]any{"decision": "dispute", "reason": "the crane was down"}); code != 200 || v.Receipt.Delay.Dispute == "" {
			t.Fatalf("dispute: %d", code)
		}
		for _, reason := range []string{"control", "rest", "breakdown", "terminal"} {
			if code, _, _ := c.call("POST", "/api/cab/delay/"+id, dispatchCode, map[string]any{"decision": "excuse", "reason": reason}); code != 200 {
				t.Fatalf("excuse %s: %d", reason, code)
			}
			if pointsLost(v) != 0 || v.Receipt.BonusLost || cab.reliability(func(x *Visit) bool { return x.ID == id }) != 100 {
				t.Fatalf("excuse %s did not restore the bonus", reason)
			}
		}
	}
}

func TestDelayWithoutLoadingEndStaysUnderReview(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 50, 0, 0, time.UTC)
	c, cab, _ := newTestCabinet(t, &now)
	id := visitAt(t, c, "7777OIL", "11111111H")
	c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "7777OIL", "direction": "in", "docLast4": "111H", "trailer": "T1"})
	now = now.Add(5 * time.Hour)
	c.call("POST", "/api/cab/gate", gateCode, map[string]any{"plate": "7777OIL", "direction": "out"})
	d := cab.find(id).Receipt.Delay
	if d == nil || d.Status != "review" || d.ExtraMin != -1 {
		t.Fatalf("want an open review without a number: %+v", d)
	}
	if code, _, _ := c.call("POST", "/api/cab/delay/"+id, dispatchCode, map[string]any{"decision": "confirm", "reason": "voluntary"}); code != 409 {
		t.Fatalf("confirmed without a loading end: %d", code)
	}
}

func TestParkingLastSpaceAndRelease(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC)
	c, cab, _ := newTestCabinet(t, &now)
	a, b := visitAt(t, c, "7777OIL", "11111111H"), visitAt(t, c, "8888OIL", "22222222J")
	if code, _, _ := c.call("POST", "/api/cab/parking", dispatchCode, map[string]any{"spaces": 1}); code != 200 {
		t.Fatal("set spaces")
	}
	park := func(id, action string) int {
		code, _, _ := c.call("POST", "/api/cab/parking/"+id, ebreCode, map[string]any{"action": action})
		return code
	}
	var wg sync.WaitGroup
	codes := make([]int, 2)
	for i, id := range []string{a, b} {
		wg.Add(1)
		go func() { defer wg.Done(); codes[i] = park(id, "reserve") }()
	}
	wg.Wait()
	if fmt.Sprint(codes) != "[200 409]" && fmt.Sprint(codes) != "[409 200]" {
		t.Fatalf("two trucks, one space: %v", codes)
	}
	win, lose := a, b
	if codes[1] == 200 {
		win, lose = b, a
	}
	if code, _, _ := c.call("POST", "/api/cab/visits/"+win+"/callin", dispatchCode, nil); code != 409 {
		t.Fatalf("called a truck that has not arrived: %d", code)
	}
	if park(win, "arrive") != 200 {
		t.Fatal("arrive")
	}
	before := len(cab.st.Messages)
	for i := 0; i < 2; i++ {
		if code, _, _ := c.call("POST", "/api/cab/visits/"+win+"/callin", dispatchCode, nil); code != 200 {
			t.Fatalf("call %d: %d", i, code)
		}
	}
	if len(cab.st.Messages) != before+1 {
		t.Fatalf("a repeated call sent %d messages", len(cab.st.Messages)-before)
	}
	if park(win, "leave") != 200 || park(win, "leave") != 200 || cab.parkingUsed() != 0 {
		t.Fatalf("leaving twice: %d spaces used", cab.parkingUsed())
	}
	if park(lose, "reserve") != 200 || cab.parkingUsed() != 1 {
		t.Fatal("the freed space was not reusable")
	}
	if code, _, _ := c.call("POST", "/api/cab/visits/"+lose+"/cancel", ebreCode, map[string]any{}); code != 200 || cab.parkingUsed() != 0 {
		t.Fatalf("cancelling did not release the space")
	}
}

func TestParkingReservationExpires(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC)
	c, cab, _ := newTestCabinet(t, &now)
	id := visitAt(t, c, "7777OIL", "11111111H")
	c.call("POST", "/api/cab/parking/"+id, ebreCode, map[string]any{"action": "reserve"})
	now = now.Add(parkingHold + time.Minute)
	c.call("GET", "/api/cab/parking", dispatchCode, nil)
	if cab.find(id).Park != "" || cab.parkingUsed() != 0 {
		t.Fatal("an unused reservation did not expire")
	}
}

func TestParkingSurvivesRestart(t *testing.T) {
	now := time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC)
	c, _, path := newTestCabinet(t, &now)
	id := visitAt(t, c, "7777OIL", "11111111H")
	c.call("POST", "/api/cab/parking/"+id, ebreCode, map[string]any{"action": "reserve"})
	c.call("POST", "/api/cab/parking/"+id, ebreCode, map[string]any{"action": "arrive"})
	again, err := newCabinet(path, nil, "", func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	if again.find(id).Park != "parked" {
		t.Fatal("parking state was lost on reload")
	}
}

func TestParkingIsolatedBetweenSandboxes(t *testing.T) {
	t.Setenv("PORTLAB_OPEN_DEMO", "1")
	clock := time.Date(2026, 12, 17, 9, 10, 0, 0, time.UTC)
	_, real, _ := newTestCabinet(t, &clock)
	router := newDemoRouter(real)
	a, err := router.box("sandbox-aaaaaaaaaaaa")
	if err != nil {
		t.Fatal(err)
	}
	b, err := router.box("sandbox-bbbbbbbbbbbb")
	if err != nil {
		t.Fatal(err)
	}
	var waiting *Visit
	for _, v := range a.cab.st.Visits {
		if v.Plate == "5050DEM" {
			waiting = v
		}
	}
	if waiting == nil || waiting.Park != "parked" {
		t.Fatal("a fresh sandbox must have a truck waiting in the parking")
	}
	waiting.Park = ""
	if a.cab.parkingUsed() != 0 || b.cab.parkingUsed() != 1 || real.parkingUsed() != 0 {
		t.Fatalf("parking leaked between sandboxes: a=%d b=%d real=%d", a.cab.parkingUsed(), b.cab.parkingUsed(), real.parkingUsed())
	}
}
