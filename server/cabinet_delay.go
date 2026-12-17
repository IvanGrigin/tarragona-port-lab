package main

// Delay review (T-0048). A long stay is a fact; who is responsible is a separate decision taken by the dispatcher.
// Nothing is deducted until a dispatcher confirms a voluntary delay, and the carrier can dispute it.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Normal drive from the quay to the exit, minutes (assumption), and the grace period before any point is lost.
const (
	exitPathMin   = 5
	delayGraceMin = 10
)

type DelayReview struct {
	// ExtraMin is the time between the end of loading and the exit, minus the normal exit path.
	// It is -1 when the terminal did not record the end of loading: responsibility cannot be calculated.
	ExtraMin int    `json:"extraMinutes"`
	Status   string `json:"status"` // review, confirmed, excused
	Reason   string `json:"reason,omitempty"`
	Points   int    `json:"points"`
	Dispute  string `json:"dispute,omitempty"`
}

var excuseReasons = map[string]bool{"terminal": true, "control": true, "rest": true, "breakdown": true, "other": true}

// delayPoints: 10 minutes of grace, then 5 points per started 10 minutes, at most 20 per visit.
func delayPoints(extra int) int {
	over := extra - delayGraceMin
	if over <= 0 {
		return 0
	}
	return min(20, 5*((over+9)/10))
}

// newDelayReview opens a review at exit when there is something to look at, and returns nil otherwise.
func newDelayReview(v *Visit, out time.Time) *DelayReview {
	if v.LoadEnd.IsZero() {
		if int(out.Sub(v.InAt)/time.Minute) > allowedStay[v.Cargo] {
			return &DelayReview{ExtraMin: -1, Status: "review"}
		}
		return nil
	}
	extra := int(out.Sub(v.LoadEnd)/time.Minute) - exitPathMin
	if extra <= delayGraceMin {
		return nil
	}
	return &DelayReview{ExtraMin: extra, Status: "review"}
}

func pointsLost(v *Visit) int {
	if v.Receipt == nil || v.Receipt.Delay == nil || v.Receipt.Delay.Status != "confirmed" {
		return 0
	}
	return v.Receipt.Delay.Points
}

// reliability is a separate score from the inspection risk: 100 minus the confirmed delay points.
func (c *cabinet) reliability(match func(v *Visit) bool) int {
	score := 100
	for _, v := range c.st.Visits {
		if match(v) {
			score -= pointsLost(v)
		}
	}
	return max(0, score)
}

// delayAction handles POST /api/cab/delay/{id}. It reports whether the state changed.
func (c *cabinet) delayAction(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
	v := c.find(r.PathValue("id"))
	if v == nil || (who.Kind == "carrier" && v.Carrier != who.Carrier) {
		fail(w, 404, "not found")
		return false
	}
	var in struct {
		Decision string `json:"decision"`
		Reason   string `json:"reason"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in) != nil {
		fail(w, 400, "invalid body")
		return false
	}
	if v.Receipt == nil || v.Receipt.Delay == nil {
		fail(w, 409, "no delay to review")
		return false
	}
	d := v.Receipt.Delay
	before := *d
	switch {
	case in.Decision == "dispute" && who.Kind == "carrier":
		text := strings.TrimSpace(in.Reason)
		if text == "" || len([]rune(text)) > 300 {
			fail(w, 400, "say why, up to 300 characters")
			return false
		}
		d.Dispute = text
	case in.Decision == "confirm" && who.Kind == "dispatcher":
		if in.Reason != "voluntary" {
			fail(w, 400, "only a voluntary delay can be confirmed")
			return false
		}
		if d.ExtraMin < 0 {
			fail(w, 409, "the terminal did not record the end of loading")
			return false
		}
		d.Status, d.Reason, d.Points = "confirmed", "voluntary", delayPoints(d.ExtraMin)
	case in.Decision == "excuse" && who.Kind == "dispatcher":
		if !excuseReasons[in.Reason] {
			fail(w, 400, "unknown reason")
			return false
		}
		d.Status, d.Reason, d.Points = "excused", in.Reason, 0
	default:
		fail(w, 403, "only the dispatcher decides on a delay")
		return false
	}
	v.Receipt.BonusLost = pointsLost(v) > 0
	if *d != before {
		by, what := who.Kind, fmt.Sprintf("delay %s (%s), %d points", d.Status, d.Reason, d.Points)
		if in.Decision == "dispute" {
			by, what = who.Carrier, "delay disputed: "+d.Dispute
		}
		v.History = append(v.History, Change{now, by, what})
	}
	writeJSON(w, 200, v)
	return *d != before
}
