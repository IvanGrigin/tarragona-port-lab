package main

// External call-in parking (T-0049): a finite number of spaces that a visit reserves, occupies and releases.
// Every request runs under the cabinet mutex, so two trucks cannot take the same last space.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

const (
	defaultParkingSpaces = 8                // demo parameter, the dispatcher can change it
	parkingHold          = 60 * time.Minute // a reservation that is not used expires
	callAhead            = 2 * time.Hour    // how early before its window a parked truck may be called
)

func holdsSpace(park string) bool { return park == "reserved" || park == "parked" || park == "called" }

func (c *cabinet) parkingSpaces() int {
	if c.st.ParkSpaces != nil {
		return *c.st.ParkSpaces
	}
	return defaultParkingSpaces
}

func (c *cabinet) parkingUsed() int {
	n := 0
	for _, v := range c.st.Visits {
		if holdsSpace(v.Park) {
			n++
		}
	}
	return n
}

// sweepParking releases expired reservations and the spaces of visits that will not come any more.
func (c *cabinet) sweepParking(now time.Time) bool {
	changed := false
	for _, v := range c.st.Visits {
		expired := v.Park == "reserved" && now.After(v.ParkUntil)
		gone := v.Park != "" && (v.Status == "cancelled" || v.Status == "noshow")
		if expired || gone {
			if expired {
				v.History = append(v.History, Change{now, "system", "parking reservation expired"})
			}
			v.Park, v.ParkUntil = "", time.Time{}
			changed = true
		}
	}
	return changed
}

// parkingAction handles POST /api/cab/parking/{id} {action: reserve|arrive|leave|alternative}.
func (c *cabinet) parkingAction(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
	v := c.find(r.PathValue("id"))
	if v == nil || (who.Kind == "carrier" && v.Carrier != who.Carrier) {
		fail(w, 404, "not found")
		return false
	}
	var in struct {
		Action string `json:"action"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&in) != nil {
		fail(w, 400, "invalid body")
		return false
	}
	loaded := !v.LoadEnd.IsZero() && (v.Status == "in" || v.Status == "out")
	before := v.Park
	switch in.Action {
	case "reserve":
		if holdsSpace(v.Park) {
			break
		}
		if v.Status != "accredited" && !loaded {
			fail(w, 409, "parking is for accredited or loaded trucks")
			return false
		}
		if c.parkingUsed() >= c.parkingSpaces() {
			fail(w, 409, "parking full")
			return false
		}
		v.Park, v.ParkUntil = "reserved", now.Add(parkingHold)
	case "arrive":
		if v.Park == "parked" || v.Park == "called" {
			break
		}
		if v.Park != "reserved" {
			fail(w, 409, "reserve a space first")
			return false
		}
		v.Park, v.ParkUntil = "parked", time.Time{}
	case "leave":
		v.Park, v.ParkUntil = "", time.Time{}
	case "alternative":
		if holdsSpace(v.Park) {
			fail(w, 409, "this truck already has a space")
			return false
		}
		v.Park = "alternative"
	default:
		fail(w, 400, "unknown action")
		return false
	}
	if v.Park != before {
		what := v.Park
		if what == "" {
			what = "space released"
		}
		v.History = append(v.History, Change{now, who.Kind, "parking: " + what})
	}
	writeJSON(w, 200, v)
	return v.Park != before
}

// callIn is the dispatcher's call to a truck waiting in the parking. Calling twice sends one message.
func (c *cabinet) callIn(w http.ResponseWriter, v *Visit, who role, now time.Time) bool {
	switch {
	case who.Kind != "dispatcher" || v.Status != "accredited":
		fail(w, 409, "cannot call in")
	case v.Park == "called":
		writeJSON(w, 200, v)
	case v.Park != "parked":
		fail(w, 409, "the truck is not at the parking")
	case now.Before(v.From.Add(-callAhead)) || now.After(v.To.Add(slotGrace)):
		fail(w, 409, "the window is not open yet")
	default:
		v.Park = "called"
		v.History = append(v.History, Change{now, "dispatcher", "called in from the external parking"})
		c.st.Messages = append(c.st.Messages, CabMessage{ID: len(c.st.Messages) + 1, At: now, To: v.Carrier,
			Text: fmt.Sprintf("%s %s: come to the gate now (called in from the external parking).", v.ID, v.Plate)})
		writeJSON(w, 200, v)
		return true
	}
	return false
}

// seedSandboxExtras gives a fresh demo sandbox something to show: trucks waiting in the parking, one of them callable
// right now whatever the hour, and one finished visit whose delay waits for the dispatcher's decision.
func (c *cabinet) seedSandboxExtras() {
	now := c.now().UTC()
	var model *Visit
	for _, v := range c.st.Visits {
		if v.Carrier == demoRoles["demo-carrier"].Carrier {
			model = v
			break
		}
	}
	if model == nil {
		return
	}
	hour := now.Truncate(time.Hour)
	mk := func(plate string) *Visit {
		v := &Visit{ID: c.nextID("V"), Carrier: model.Carrier, Plate: plate, Trailer: model.Trailer, Cargo: "standard", Body: "curtain",
			Terminal: "central", From: hour, To: hour.Add(time.Hour), Driver: model.Driver, Vehicle: model.Vehicle, Demo: true,
			History: []Change{{now, "system", "demo booking"}}}
		c.st.Visits = append(c.st.Visits, v)
		return v
	}
	waiting := mk("5050DEM")
	waiting.Status, waiting.Park = "accredited", "parked"
	_ = c.sign(waiting, now)
	done := mk("6060DEM")
	done.Status = "out"
	done.InAt, done.LoadStart, done.LoadEnd = now.Add(-100*time.Minute), now.Add(-70*time.Minute), now.Add(-40*time.Minute)
	done.Receipt = &Receipt{In: done.InAt, Out: now, Minutes: 100, OnTime: true, Allowed: allowedStay["standard"], Overstay: 100 - allowedStay["standard"],
		Delay: newDelayReview(done, now)}
}
