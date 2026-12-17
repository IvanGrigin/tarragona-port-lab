package main

// Accounts for carrier operators, dispatchers and gate staff (T-0026).
// Role codes come from the protected env file; state lives in one JSON file.

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/binary"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"math/big"
	"net/http"
	"os"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
	_ "time/tzdata"
)

const gateName = "Eix Transversal"

// Tolerance around the booked hour, in the spirit of the HHLA slot rules.
const slotGrace = 30 * time.Minute

type cargoClass struct {
	Key       string   `json:"key"`
	Body      string   `json:"body"`
	Terminals []string `json:"terminals"`
}

// Frozen contract shared with docs/sim-engine.js (T-0025). Body is the vehicle body the cargo needs.
var cargoClasses = []cargoClass{
	{"standard", "curtain", []string{"central", "navarra"}},
	{"grain", "tipper", []string{"central", "navarra"}},
	{"meal", "tipper", []string{"central", "navarra"}},
	{"oil", "tanker", []string{"central"}},
	{"chilled", "reefer", []string{"central"}},
	{"inspection", "curtain", []string{"west"}},
	{"urgent", "van", []string{"central", "navarra"}},
}

var bodies = map[string]bool{"curtain": true, "tipper": true, "tanker": true, "reefer": true, "van": true}

// Company, driver and vehicle registers, as in one-time carrier registration at Shanghai, Ningbo,
// Qingdao and Singapore. Identity documents are kept as the last four characters plus a salted hash.
type Company struct {
	ID      string    `json:"id"`
	Name    string    `json:"name"`
	VAT     string    `json:"vat"`
	Country string    `json:"country"`
	Status  string    `json:"status"`
	Updated time.Time `json:"updated"`
}

type Driver struct {
	ID         string    `json:"id"`
	Carrier    string    `json:"carrier"`
	Name       string    `json:"name"`
	DocType    string    `json:"docType"`
	DocLast4   string    `json:"docLast4"`
	DocHash    string    `json:"-"`
	Licence    string    `json:"licence"`
	LicenceExp time.Time `json:"licenceExpiry"`
	Lang       string    `json:"lang"`
	Approved   bool      `json:"approved"`
	Strikes    int       `json:"strikes"`
	Blocked    bool      `json:"blocked"`
	Status     string    `json:"status"`
	Problems   []string  `json:"problems"`
}

type Vehicle struct {
	ID       string    `json:"id"`
	Carrier  string    `json:"carrier"`
	Plate    string    `json:"plate"`
	Trailer  string    `json:"trailer"`
	Body     string    `json:"body"`
	ITVExp   time.Time `json:"itvExpiry"`
	InsExp   time.Time `json:"insuranceExpiry"`
	ADR      bool      `json:"adr"`
	Approved bool      `json:"approved"`
	Status   string    `json:"status"`
	Problems []string  `json:"problems"`
}

type Receipt struct {
	In         time.Time `json:"in"`
	Out        time.Time `json:"out"`
	Minutes    int       `json:"minutes"`
	OnTime     bool      `json:"onTime"`
	DriverName string    `json:"driver"`
	Allowed    int       `json:"allowedMinutes"`
	Overstay   int       `json:"overstayMinutes"`
	BonusLost  bool      `json:"bonusLost"`
	// Delay is present when the stay needs a responsibility decision (T-0048). No fee is calculated.
	Delay *DelayReview `json:"delay,omitempty"`
}

// Allowed stay inside the port per cargo class, in minutes (assumption until the Port Authority sets it).
var allowedStay = map[string]int{"standard": 60, "grain": 90, "meal": 90, "oil": 120, "chilled": 60, "inspection": 150, "urgent": 45}

// External waiting area outside the gate, where early trucks wait to be called in (location given by the team).
var callInParking = map[string]any{"name": "Truck parking · Pol. Ind. Francolí (READY Tarragona area)", "distanceKm": 0.5,
	"lat": 41.1205, "lon": 1.2310, "note": "approximate"}

type Incident struct {
	ID      int       `json:"id"`
	At      time.Time `json:"at"`
	Kind    string    `json:"kind"`
	Visit   string    `json:"visit"`
	Carrier string    `json:"carrier"`
	Driver  string    `json:"driver"`
	Vehicle string    `json:"vehicle"`
	Detail  string    `json:"detail"`
}

// Assumed trucks per hour per terminal when the dispatcher has not set a value.
var defaultCapacity = map[string]int{"central": 6, "navarra": 4, "west": 2}

type Change struct {
	At   time.Time `json:"at"`
	By   string    `json:"by"`
	What string    `json:"what"`
}

type Visit struct {
	ID        string    `json:"id"`
	Carrier   string    `json:"carrier"`
	Plate     string    `json:"plate"`
	Trailer   string    `json:"trailer"`
	Cargo     string    `json:"cargo"`
	Body      string    `json:"body"`
	Terminal  string    `json:"terminal"`
	From      time.Time `json:"from"`
	To        time.Time `json:"to"`
	SEA       string    `json:"sea"`
	Driver    string    `json:"driver"`
	Vehicle   string    `json:"vehicle"`
	NetKg     int       `json:"netKg,omitempty"`
	Sealed    bool      `json:"sealed,omitempty"`
	SealHash  string    `json:"sealHash,omitempty"`
	InAt      time.Time `json:"inAt,omitempty"`
	StayUntil time.Time `json:"stayUntil,omitempty"`
	LoadStart time.Time `json:"loadStart,omitempty"`
	LoadEnd   time.Time `json:"loadEnd,omitempty"`
	Park      string    `json:"parking,omitempty"`
	ParkUntil time.Time `json:"parkingUntil,omitempty"`
	Inspect   bool      `json:"inspect,omitempty"`
	InspectP  float64   `json:"inspectProbability,omitempty"`
	Receipt   *Receipt  `json:"receipt,omitempty"`
	Status    string    `json:"status"`
	Late      bool      `json:"late,omitempty"`
	Pass      string    `json:"pass,omitempty"`
	Check     string    `json:"check,omitempty"`
	Demo      bool      `json:"demo,omitempty"`
	History   []Change  `json:"history"`
}

type GateEvent struct {
	ID        int       `json:"id"`
	At        time.Time `json:"at"`
	Plate     string    `json:"plate"`
	Visit     string    `json:"visit"`
	Direction string    `json:"direction"`
	Decision  string    `json:"decision"`
	Minutes   int       `json:"minutes,omitempty"`
	Prev      string    `json:"prev,omitempty"`
	Hash      string    `json:"hash,omitempty"`
}

type CabMessage struct {
	ID   int       `json:"id"`
	At   time.Time `json:"at"`
	To   string    `json:"to"`
	Text string    `json:"text"`
}

type cabState struct {
	Key       string         `json:"key"`
	Visits    []*Visit       `json:"visits"`
	Events    []GateEvent    `json:"events"`
	Messages  []CabMessage   `json:"messages"`
	Capacity  map[string]int `json:"capacity"`
	Seq       int            `json:"seq"`
	Companies []*Company     `json:"companies"`
	Drivers   []*Driver      `json:"drivers"`
	Vehicles  []*Vehicle     `json:"vehicles"`
	Salt      string         `json:"salt"`
	Incidents []Incident     `json:"incidents"`
	// ParkSpaces is the size of the external parking in this demo; nil means the default.
	ParkSpaces *int `json:"parkingSpaces,omitempty"`
}

type role struct {
	Kind    string `json:"role"`
	Carrier string `json:"carrier,omitempty"`
}

type cabinet struct {
	mu     sync.Mutex
	path   string
	codes  map[string]role
	origin string
	now    func() time.Time
	st     cabState
	priv   *ecdsa.PrivateKey
	guard  failGuard
	// sandbox marks an open-demo sandbox (T-0046): its own data, which a demo visitor may reset.
	sandbox bool
}

// Role codes shorter than this are ignored; production codes are generated with crypto/rand (24+ characters).
const minCode = 20

// parseCodes reads the dispatcher and gate codes and "carrierID:code,carrierID:code".
func parseCodes(dispatch, gate, carriers string) map[string]role {
	out := map[string]role{}
	if len(dispatch) >= minCode {
		out[dispatch] = role{Kind: "dispatcher"}
	}
	if len(gate) >= minCode {
		out[gate] = role{Kind: "gate"}
	}
	for _, item := range strings.Split(carriers, ",") {
		id, code, ok := strings.Cut(strings.TrimSpace(item), ":")
		if ok && id != "" && len(code) >= minCode {
			out[code] = role{Kind: "carrier", Carrier: id}
		}
	}
	return out
}

func newCabinet(path string, codes map[string]role, origin string, now func() time.Time) (*cabinet, error) {
	c := &cabinet{path: path, codes: codes, origin: origin, now: now}
	if path != "" {
		if data, err := os.ReadFile(path); err == nil {
			if data, err = openState(data); err != nil {
				return nil, err
			}
			if err := json.Unmarshal(data, &c.st); err != nil {
				return nil, err
			}
		}
	}
	if c.st.Capacity == nil {
		c.st.Capacity = map[string]int{}
	}
	if k := os.Getenv("PORTLAB_CABINET_KEY"); k != "" {
		// Production: the signing key lives in the protected env file, not in the data file or its backups.
		c.st.Key = k
	}
	if c.st.Key == "" {
		priv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
		if err != nil {
			return nil, err
		}
		c.st.Key = base64.RawURLEncoding.EncodeToString(priv.D.FillBytes(make([]byte, 32)))
	}
	d, err := base64.RawURLEncoding.DecodeString(c.st.Key)
	if err != nil || len(d) != 32 {
		return nil, errors.New("invalid cabinet key")
	}
	c.priv = new(ecdsa.PrivateKey)
	c.priv.Curve = elliptic.P256()
	c.priv.D = new(big.Int).SetBytes(d)
	c.priv.X, c.priv.Y = c.priv.Curve.ScalarBaseMult(d)
	if c.st.Salt == "" {
		salt := make([]byte, 16)
		if _, err := rand.Read(salt); err != nil {
			return nil, err
		}
		c.st.Salt = base64.RawURLEncoding.EncodeToString(salt)
	}
	if len(c.st.Visits) == 0 {
		c.seed()
	}
	return c, c.save()
}

func (c *cabinet) save() error {
	if c.path == "" {
		return nil
	}
	data, err := json.Marshal(c.st)
	if err != nil {
		return err
	}
	if data, err = sealState(data); err != nil {
		return err
	}
	if err := os.WriteFile(c.path+".tmp", data, 0600); err != nil {
		return err
	}
	return os.Rename(c.path+".tmp", c.path)
}

// demoRoles are public sign-in codes, accepted only while PORTLAB_OPEN_DEMO=1 (open demo for jury and team).
var demoRoles = map[string]role{
	"demo-carrier":    {Kind: "carrier", Carrier: "ebre"},
	"demo-dispatcher": {Kind: "dispatcher"},
	"demo-gate":       {Kind: "gate"},
	"demo-terminal":   {Kind: "terminal"},
}

func openDemo() bool { return os.Getenv("PORTLAB_OPEN_DEMO") == "1" }

func (c *cabinet) who(r *http.Request) (role, bool) {
	if demo, ok := demoRoles[r.Header.Get("X-Role-Code")]; ok && openDemo() {
		return demo, true
	}
	given := sha256.Sum256([]byte(r.Header.Get("X-Role-Code")))
	found, out := 0, role{}
	for k, v := range c.codes {
		want := sha256.Sum256([]byte(k))
		if subtle.ConstantTimeCompare(given[:], want[:]) == 1 {
			found, out = 1, v
		}
	}
	return out, found == 1
}

func normPlate(p string) string {
	var b strings.Builder
	for _, ch := range strings.ToUpper(p) {
		if (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') {
			b.WriteRune(ch)
		}
	}
	return b.String()
}

func classOf(key string) (cargoClass, bool) {
	for _, c := range cargoClasses {
		if c.Key == key {
			return c, true
		}
	}
	return cargoClass{}, false
}

func allowed(c cargoClass, terminal string) bool {
	for _, t := range c.Terminals {
		if t == terminal {
			return true
		}
	}
	return false
}

func capKey(terminal string, hour time.Time) string {
	return terminal + "|" + hour.UTC().Format(time.RFC3339)
}

func (c *cabinet) capacity(terminal string, hour time.Time) int {
	if v, ok := c.st.Capacity[capKey(terminal, hour)]; ok {
		return v
	}
	return defaultCapacity[terminal]
}

func active(status string) bool {
	return status == "booked" || status == "accredited" || status == "in"
}

func (c *cabinet) booked(terminal string, hour time.Time, skip string) int {
	n := 0
	for _, v := range c.st.Visits {
		if v.ID != skip && v.Terminal == terminal && v.From.Equal(hour) && (active(v.Status) || v.Status == "out") {
			n++
		}
	}
	return n
}

// sweep marks bookings that never arrived as no-shows, 30 minutes after their window.
func (c *cabinet) sweep(now time.Time) bool {
	changed := c.sweepParking(now)
	for _, v := range c.st.Visits {
		if (v.Status == "booked" || v.Status == "accredited") && now.After(v.To.Add(slotGrace)) {
			v.Status = "noshow"
			v.History = append(v.History, Change{now, "system", "no-show"})
			changed = true
		}
	}
	return changed
}

func (c *cabinet) find(id string) *Visit {
	for _, v := range c.st.Visits {
		if v.ID == id {
			return v
		}
	}
	return nil
}

func (c *cabinet) company(id string) *Company {
	for _, x := range c.st.Companies {
		if x.ID == id {
			return x
		}
	}
	return nil
}

func (c *cabinet) driver(id, carrier string) *Driver {
	for _, x := range c.st.Drivers {
		if x.ID == id && x.Carrier == carrier {
			return x
		}
	}
	return nil
}

func (c *cabinet) vehicle(id, carrier string) *Vehicle {
	for _, x := range c.st.Vehicles {
		if x.ID == id && x.Carrier == carrier {
			return x
		}
	}
	return nil
}

// checkDriver is the automatic document pre-check: format and validity on the given day.
func checkDriver(d *Driver, on time.Time) {
	d.Problems = nil
	if len([]rune(strings.TrimSpace(d.Name))) < 3 {
		d.Problems = append(d.Problems, "name")
	}
	if !map[string]bool{"DNI": true, "NIE": true, "PASSPORT": true, "EU_ID": true}[d.DocType] || len(d.DocLast4) != 4 {
		d.Problems = append(d.Problems, "document")
	}
	if d.Licence != "C" && d.Licence != "CE" && d.Licence != "C1E" {
		d.Problems = append(d.Problems, "licence class")
	}
	if !d.LicenceExp.After(on) {
		d.Problems = append(d.Problems, "licence expired")
	}
	d.Status = reviewStatus(d.Problems, d.Approved)
}

func checkVehicle(v *Vehicle, on time.Time) {
	v.Problems = nil
	if len(v.Plate) < 4 || len(v.Plate) > 12 || len(v.Trailer) > 12 {
		v.Problems = append(v.Problems, "plate")
	}
	if !bodies[v.Body] {
		v.Problems = append(v.Problems, "body")
	}
	if !v.ITVExp.After(on) {
		v.Problems = append(v.Problems, "ITV expired")
	}
	if !v.InsExp.After(on) {
		v.Problems = append(v.Problems, "insurance expired")
	}
	v.Status = reviewStatus(v.Problems, v.Approved)
}

const maxPerCarrier = 300

func (c *cabinet) count(carrier, kind string) int {
	n := 0
	if kind == "driver" {
		for _, x := range c.st.Drivers {
			if x.Carrier == carrier {
				n++
			}
		}
	} else {
		for _, x := range c.st.Vehicles {
			if x.Carrier == carrier {
				n++
			}
		}
	}
	return n
}

// prune drops closed visits older than 60 days and bounds the store, so memory stays within the service limit.
func (c *cabinet) prune(now time.Time) {
	keep := c.st.Visits[:0]
	for _, v := range c.st.Visits {
		if !active(v.Status) && v.To.Before(now.AddDate(0, 0, -60)) {
			continue
		}
		keep = append(keep, v)
	}
	c.st.Visits = keep
	if len(c.st.Visits) > 50000 {
		c.st.Visits = c.st.Visits[len(c.st.Visits)-50000:]
	}
}

// incident records a misuse; per the SIT/SAP regulation (p. 4) the third one blocks the driver.
func (c *cabinet) incident(v *Visit, kind, detail string, now time.Time) {
	c.st.Incidents = append(c.st.Incidents, Incident{ID: len(c.st.Incidents) + 1, At: now, Kind: kind, Visit: v.ID, Carrier: v.Carrier, Driver: v.Driver, Vehicle: v.Vehicle, Detail: detail})
	if len(c.st.Incidents) > 20000 {
		c.st.Incidents = c.st.Incidents[len(c.st.Incidents)-20000:]
	}
	if d := c.driver(v.Driver, v.Carrier); d != nil {
		d.Strikes++
		if d.Strikes >= 3 {
			d.Blocked = true
		}
	}
	v.History = append(v.History, Change{now, "gate", "incident: " + kind})
}

type risk struct {
	Risk    int      `json:"risk"`
	Reasons []string `json:"reasons"`
}

// riskOf scores a driver, vehicle or company from its own history (0 = no concern, 100 = highest).
// Weights are stated assumptions: incident 30, no-show 15, late 10, new entity 15, on-time visit −2.
// Time spent inside does not enter here: delay points are a separate reliability score (T-0048).
func (c *cabinet) riskOf(match func(v *Visit) bool, incidents func(i Incident) bool) risk {
	var late, noshow, done, ontime, inc int
	for _, v := range c.st.Visits {
		if !match(v) {
			continue
		}
		switch {
		case v.Status == "noshow":
			noshow++
		case v.Status == "in" || v.Status == "out":
			done++
			if v.Late {
				late++
			} else {
				ontime++
			}
		}
	}
	for _, i := range c.st.Incidents {
		if incidents(i) {
			inc++
		}
	}
	score := 30*inc + 15*noshow + 10*late - 2*ontime
	r := risk{}
	add := func(n int, what string) {
		if n > 0 {
			r.Reasons = append(r.Reasons, fmt.Sprintf("%d %s", n, what))
		}
	}
	add(inc, "incidents")
	add(noshow, "no-shows")
	add(late, "late arrivals")
	if done < 3 {
		score += 15
		r.Reasons = append(r.Reasons, "new or few visits")
	}
	r.Risk = max(0, min(100, score))
	return r
}

func (c *cabinet) visitRisk(v *Visit) (int, []string) {
	d := c.riskOf(func(x *Visit) bool { return x.Driver == v.Driver }, func(i Incident) bool { return i.Driver == v.Driver })
	t := c.riskOf(func(x *Visit) bool { return x.Vehicle == v.Vehicle }, func(i Incident) bool { return i.Vehicle == v.Vehicle })
	o := c.riskOf(func(x *Visit) bool { return x.Carrier == v.Carrier }, func(i Incident) bool { return i.Carrier == v.Carrier })
	worst := max(d.Risk, t.Risk, o.Risk)
	var reasons []string
	for _, part := range []struct {
		who string
		r   risk
	}{{"driver", d}, {"vehicle", t}, {"company", o}} {
		if len(part.r.Reasons) > 0 {
			reasons = append(reasons, fmt.Sprintf("%s %d: %s", part.who, part.r.Risk, strings.Join(part.r.Reasons, ", ")))
		}
	}
	return worst, reasons
}

// drawInspection: base 3 % plus up to 50 % from risk, capped at 60 %, drawn with crypto/rand so nobody can predict it.
func drawInspection(riskScore int) (bool, float64) {
	p := min(0.6, 0.03+0.5*float64(riskScore)/100)
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return true, p
	}
	u := float64(binary.BigEndian.Uint64(b[:])>>11) / (1 << 53)
	return u < p, p
}

// reviewStatus: automatic document problems reject; otherwise the port must approve before the first booking.
func reviewStatus(problems []string, approved bool) string {
	switch {
	case len(problems) > 0:
		return "rejected"
	case !approved:
		return "pending"
	}
	return "verified"
}

func (c *cabinet) docHash(number string) string {
	h := sha256.Sum256([]byte(c.st.Salt + "|" + strings.ToUpper(strings.TrimSpace(number))))
	return base64.RawURLEncoding.EncodeToString(h[:12])
}

func last4(number string) string {
	n := normPlate(number)
	if len(n) < 4 {
		return ""
	}
	return n[len(n)-4:]
}

// sign issues a pass in the docs/pass.js format: base64url(JSON array) "." base64url(r||s).
func (c *cabinet) sign(v *Visit, now time.Time) error {
	nonce := make([]byte, 12)
	if _, err := rand.Read(nonce); err != nil {
		return err
	}
	iso := func(t time.Time) string { return t.UTC().Format("2006-01-02T15:04:05.000Z") }
	body, err := json.Marshal([]any{1, v.ID, v.Plate, v.Trailer, gateName, v.Terminal,
		iso(v.From.Add(-slotGrace)), iso(v.To.Add(slotGrace)), iso(now), base64.RawURLEncoding.EncodeToString(nonce)})
	if err != nil {
		return err
	}
	digest := sha256.Sum256(body)
	r, s, err := ecdsa.Sign(rand.Reader, c.priv, digest[:])
	if err != nil {
		return err
	}
	sig := append(r.FillBytes(make([]byte, 32)), s.FillBytes(make([]byte, 32))...)
	v.Pass = base64.RawURLEncoding.EncodeToString(body) + "." + base64.RawURLEncoding.EncodeToString(sig)
	v.Check = checkCode(v.Pass)
	return nil
}

// checkCode matches PortPass.checkCode: six characters from SHA-256 of the token.
func checkCode(token string) string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	h := sha256.Sum256([]byte(strings.TrimSpace(token)))
	out := make([]byte, 6)
	for i := range out {
		out[i] = alphabet[int(h[i])%len(alphabet)]
	}
	return string(out)
}

func (c *cabinet) publicJWK() map[string]string {
	enc := base64.RawURLEncoding
	return map[string]string{"kty": "EC", "crv": "P-256",
		"x": enc.EncodeToString(c.priv.X.FillBytes(make([]byte, 32))),
		"y": enc.EncodeToString(c.priv.Y.FillBytes(make([]byte, 32)))}
}

func (c *cabinet) nextID(prefix string) string {
	c.st.Seq++
	return fmt.Sprintf("%s-%05d", prefix, c.st.Seq)
}

// seed creates a clearly marked synthetic day so every role has something to work with.
func (c *cabinet) seed() {
	now := c.now().UTC()
	day := madridDay(now)
	carriers := []string{}
	for _, r := range c.codes {
		if r.Kind == "carrier" {
			carriers = append(carriers, r.Carrier)
		}
	}
	// The open demo carrier must own seeded visits, or its account is empty.
	if d := demoRoles["demo-carrier"].Carrier; openDemo() && !slices.Contains(carriers, d) {
		carriers = append(carriers, d)
	}
	sort.Strings(carriers)
	if len(carriers) == 0 {
		carriers = []string{"demo"}
	}
	names := map[string]string{"ebre": "Transports Ebre SL (demo)", "agri": "AgriLog Iberia SA (demo)"}
	for i, id := range carriers {
		name := names[id]
		if name == "" {
			name = strings.ToUpper(id[:1]) + id[1:] + " (demo)"
		}
		c.st.Companies = append(c.st.Companies, &Company{ID: id, Name: name, VAT: fmt.Sprintf("ESB%08d", 43000000+i*1171), Country: "ES", Status: "approved", Updated: now})
		for j, person := range []string{"Jordi P.", "Ana M.", "Mihai C."} {
			d := &Driver{ID: c.nextID("D"), Carrier: id, Name: person, DocType: []string{"DNI", "NIE", "EU_ID"}[j], DocLast4: fmt.Sprintf("%04d", 1000+i*300+j*7),
				Licence: "CE", LicenceExp: day.AddDate(2, 0, 0), Lang: []string{"ca", "es", "ro"}[j]}
			d.DocHash = c.docHash(id + d.DocLast4)
			d.Approved = true
			checkDriver(d, day)
			c.st.Drivers = append(c.st.Drivers, d)
		}
	}
	plates := []string{"4821KLM", "1093HJT", "7742FRB", "3310GPX", "5567DWN", "8204LKC", "2290MZS", "6615BTR", "9032CNP", "4478JHV", "1186KZD", "7359FGW"}
	for i, plate := range plates {
		class := cargoClasses[i%len(cargoClasses)]
		hour := day.Add(time.Duration(6+i) * time.Hour)
		carrier := carriers[i%len(carriers)]
		veh := &Vehicle{ID: c.nextID("T"), Carrier: carrier, Plate: plate, Trailer: fmt.Sprintf("R%04d", 2100+i*37), Body: class.Body,
			ITVExp: day.AddDate(0, 8, 0), InsExp: day.AddDate(1, 0, 0), ADR: class.Key == "oil", Approved: true}
		checkVehicle(veh, day)
		c.st.Vehicles = append(c.st.Vehicles, veh)
		var drv *Driver
		for _, d := range c.st.Drivers {
			if d.Carrier == carrier {
				drv = d
				if (i/len(carriers))%3 == 0 {
					break
				}
			}
		}
		v := &Visit{ID: c.nextID("V"), Carrier: carrier, Plate: plate, Trailer: veh.Trailer,
			Cargo: class.Key, Body: class.Body, Terminal: class.Terminals[i%len(class.Terminals)], From: hour, To: hour.Add(time.Hour),
			SEA: fmt.Sprintf("SEA-%d", 52000+i*7), Driver: drv.ID, Vehicle: veh.ID, Status: "booked", Demo: true, History: []Change{{now, "system", "demo booking"}}}
		if i%3 != 2 {
			v.Status = "accredited"
			_ = c.sign(v, now)
		}
		c.st.Visits = append(c.st.Visits, v)
	}
	c.sweep(now)
}

func (c *cabinet) cors(w http.ResponseWriter, r *http.Request) {
	if c.origin != "" && r.Header.Get("Origin") == c.origin {
		w.Header().Set("Access-Control-Allow-Origin", c.origin)
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Role-Code, X-Demo-Box")
		w.Header().Set("Access-Control-Max-Age", "600")
	}
	w.Header().Set("Cache-Control", "no-store")
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, code int, reason string) {
	writeJSON(w, code, map[string]string{"error": reason})
}

// The port works on Europe/Madrid days: a day starts at local midnight, not at 00:00 UTC.
var madrid = func() *time.Location {
	if l, err := time.LoadLocation("Europe/Madrid"); err == nil {
		return l
	}
	return time.FixedZone("CET", 3600)
}()

func madridDay(t time.Time) time.Time {
	y, m, d := t.In(madrid).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, madrid).UTC()
}

func dayOf(r *http.Request, now time.Time) time.Time {
	if d, err := time.ParseInLocation("2006-01-02", r.URL.Query().Get("day"), madrid); err == nil {
		return d.UTC()
	}
	return madridDay(now)
}

func (c *cabinet) routes(mux *http.ServeMux) {
	// handle wraps every endpoint: CORS, role check, lock, lazy no-show sweep, save on change.
	handle := func(pattern string, roles string, fn func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			c.cors(w, r)
			ip := clientIP(r)
			if c.guard.blocked(ip, c.now()) {
				fail(w, http.StatusTooManyRequests, "too many attempts")
				return
			}
			who, ok := c.who(r)
			if !ok || !strings.Contains(roles, who.Kind) {
				if !ok {
					c.guard.failure(ip, c.now())
				}
				fail(w, http.StatusUnauthorized, "unauthorised")
				return
			}
			c.mu.Lock()
			defer c.mu.Unlock()
			now := c.now().UTC()
			dirty := c.sweep(now)
			c.prune(now)
			if fn(w, r, who, now) || dirty {
				// The response is already written; a failed write is retried by the next change.
				_ = c.save()
			}
		})
	}
	preflight := func(w http.ResponseWriter, r *http.Request) { c.cors(w, r); w.WriteHeader(http.StatusNoContent) }
	for _, p := range []string{"/api/cab/me", "/api/cab/visits", "/api/cab/visits/{id}/{action}", "/api/cab/gate", "/api/cab/events", "/api/cab/load", "/api/cab/capacity", "/api/cab/messages", "/api/cab/reset", "/api/cab/register", "/api/cab/register/{kind}", "/api/cab/stats", "/api/cab/ratings"} {
		mux.HandleFunc("OPTIONS "+p, preflight)
	}

	mux.HandleFunc("GET /api/cab/config", func(w http.ResponseWriter, r *http.Request) {
		c.cors(w, r)
		writeJSON(w, 200, map[string]any{"cargo": cargoClasses, "capacity": defaultCapacity, "gate": gateName,
			"graceMinutes": int(slotGrace / time.Minute), "publicKey": c.publicJWK(), "open": openDemo()})
	})
	handle("GET /api/cab/me", "carrier dispatcher gate terminal", func(w http.ResponseWriter, _ *http.Request, who role, _ time.Time) bool {
		writeJSON(w, 200, who)
		return false
	})

	handle("GET /api/cab/visits", "carrier dispatcher gate terminal", func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
		day := dayOf(r, now)
		out := []*Visit{}
		for _, v := range c.st.Visits {
			if v.From.Before(day) || !v.From.Before(day.Add(24*time.Hour)) {
				continue
			}
			if who.Kind == "carrier" && v.Carrier != who.Carrier {
				continue
			}
			if who.Kind == "gate" || who.Kind == "terminal" {
				copy := *v
				copy.History = nil
				out = append(out, &copy)
				continue
			}
			out = append(out, v)
		}
		sort.Slice(out, func(i, j int) bool { return out[i].From.Before(out[j].From) })
		writeJSON(w, 200, out)
		return false
	})

	handle("POST /api/cab/visits", "carrier", func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
		var in struct {
			Driver   string    `json:"driver"`
			Vehicle  string    `json:"vehicle"`
			Cargo    string    `json:"cargo"`
			Terminal string    `json:"terminal"`
			SEA      string    `json:"sea"`
			From     time.Time `json:"from"`
			NetKg    int       `json:"netKg"`
			Seal     string    `json:"seal"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in) != nil {
			fail(w, 400, "invalid body")
			return false
		}
		class, ok := classOf(in.Cargo)
		hour := in.From.UTC()
		company, drv, veh := c.company(who.Carrier), c.driver(in.Driver, who.Carrier), c.vehicle(in.Vehicle, who.Carrier)
		if drv != nil {
			checkDriver(drv, hour)
		}
		if veh != nil {
			checkVehicle(veh, hour)
		}
		switch {
		case company == nil || company.Status != "approved":
			fail(w, 409, "company not approved")
		case drv == nil || drv.Status != "verified":
			fail(w, 409, "driver documents")
		case drv.Blocked:
			fail(w, 409, "driver blocked")
		case veh == nil || veh.Status != "verified":
			fail(w, 409, "vehicle documents")
		case !ok:
			fail(w, 400, "cargo")
		case !allowed(class, in.Terminal):
			fail(w, 409, "terminal not allowed for cargo")
		case class.Key != "urgent" && veh.Body != class.Body:
			fail(w, 409, "vehicle body does not suit cargo")
		case !hour.Equal(hour.Truncate(time.Hour)) || hour.Before(now.Truncate(time.Hour)) || hour.After(now.Add(7*24*time.Hour)):
			fail(w, 400, "slot")
		case c.booked(in.Terminal, hour, "") >= c.capacity(in.Terminal, hour):
			fail(w, 409, "slot full")
		case len(in.SEA) > 30:
			fail(w, 400, "sea")
		case in.NetKg < 0 || in.NetKg > 60000:
			fail(w, 400, "net weight")
		case len(in.Seal) > 30:
			fail(w, 400, "seal")
		default:
			for _, v := range c.st.Visits {
				if (v.Plate == veh.Plate || v.Driver == drv.ID) && active(v.Status) && v.From.Equal(hour) {
					fail(w, 409, "conflict")
					return false
				}
			}
			v := &Visit{ID: c.nextID("V"), Carrier: who.Carrier, Plate: veh.Plate, Trailer: veh.Trailer, Cargo: class.Key, Body: veh.Body,
				Terminal: in.Terminal, From: hour, To: hour.Add(time.Hour), SEA: strings.TrimSpace(in.SEA), Driver: drv.ID, Vehicle: veh.ID,
				NetKg: in.NetKg, Status: "booked", History: []Change{{now, who.Carrier, "booked"}}}
			if seal := normPlate(in.Seal); seal != "" {
				v.Sealed, v.SealHash = true, c.sealHash(seal)
			}
			c.st.Visits = append(c.st.Visits, v)
			writeJSON(w, 201, v)
			return true
		}
		return false
	})

	handle("POST /api/cab/visits/{id}/{action}", "carrier dispatcher terminal", func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
		v := c.find(r.PathValue("id"))
		if v == nil || (who.Kind == "carrier" && v.Carrier != who.Carrier) {
			fail(w, 404, "not found")
			return false
		}
		// The terminal only records loading on trucks inside the port (T-0046).
		if a := r.PathValue("action"); who.Kind == "terminal" && a != "loadstart" && a != "loadend" {
			fail(w, 403, "terminal can only record loading")
			return false
		}
		var in struct {
			Induction bool      `json:"induction"`
			From      time.Time `json:"from"`
			Note      string    `json:"note"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in)
		note := strings.TrimSpace(in.Note)
		if len([]rune(note)) > 300 {
			note = string([]rune(note)[:300])
		}
		by := who.Kind
		if who.Carrier != "" {
			by = who.Carrier
		}
		switch r.PathValue("action") {
		case "loadstart", "loadend":
			// Actual loading times at the terminal: plan versus actual at the quay (T-0046).
			start := r.PathValue("action") == "loadstart"
			if who.Kind == "carrier" || v.Status != "in" || (start && !v.LoadStart.IsZero()) || (!start && (v.LoadStart.IsZero() || !v.LoadEnd.IsZero())) {
				fail(w, 409, "cannot record loading")
				return false
			}
			if start {
				v.LoadStart = now
				v.History = append(v.History, Change{now, who.Kind, "loading started at " + v.Terminal})
			} else {
				v.LoadEnd = now
				v.History = append(v.History, Change{now, who.Kind, fmt.Sprintf("loading finished, %d min", int(now.Sub(v.LoadStart).Minutes()))})
			}
		case "accredit":
			if who.Kind != "carrier" || !in.Induction || (v.Status != "booked" && v.Status != "accredited") {
				fail(w, 409, "cannot accredit")
				return false
			}
			if d := c.driver(v.Driver, v.Carrier); d != nil && d.Blocked {
				fail(w, 409, "driver blocked")
				return false
			}
			if err := c.sign(v, now); err != nil {
				fail(w, 500, "signing failed")
				return false
			}
			v.Status = "accredited"
			v.History = append(v.History, Change{now, by, "induction done, pass issued"})
		case "cancel":
			if !(v.Status == "booked" || v.Status == "accredited") {
				fail(w, 409, "cannot cancel")
				return false
			}
			v.Status, v.Pass, v.Check = "cancelled", "", ""
			v.Park, v.ParkUntil = "", time.Time{}
			v.History = append(v.History, Change{now, by, strings.TrimSpace("cancelled " + note)})
		case "callin":
			return c.callIn(w, v, who, now)
		case "move":
			hour := in.From.UTC()
			if who.Kind != "dispatcher" || !(v.Status == "booked" || v.Status == "accredited") || !hour.Equal(hour.Truncate(time.Hour)) || hour.Before(now.Truncate(time.Hour)) {
				fail(w, 409, "cannot move")
				return false
			}
			if c.booked(v.Terminal, hour, v.ID) >= c.capacity(v.Terminal, hour) {
				fail(w, 409, "slot full")
				return false
			}
			old := v.From
			v.From, v.To = hour, hour.Add(time.Hour)
			if v.Status == "accredited" {
				if err := c.sign(v, now); err != nil {
					fail(w, 500, "signing failed")
					return false
				}
			}
			v.History = append(v.History, Change{now, "dispatcher", strings.TrimSpace(fmt.Sprintf("moved %s → %s %s", old.Format(time.RFC3339), hour.Format(time.RFC3339), note))})
			c.st.Messages = append(c.st.Messages, CabMessage{ID: len(c.st.Messages) + 1, At: now, To: v.Carrier,
				Text: strings.TrimSpace(fmt.Sprintf("%s %s: %s → %s. %s", v.ID, v.Plate, old.Format(time.RFC3339), hour.Format(time.RFC3339), note))})
		default:
			fail(w, 404, "unknown action")
			return false
		}
		writeJSON(w, 200, v)
		return true
	})

	handle("POST /api/cab/gate", "gate", func(w http.ResponseWriter, r *http.Request, _ role, now time.Time) bool {
		var in struct {
			Plate     string `json:"plate"`
			Token     string `json:"token"`
			Direction string `json:"direction"`
			DocLast4  string `json:"docLast4"`
			Trailer   string `json:"trailer"`
			GrossKg   int    `json:"grossKg"`
			Seal      string `json:"seal"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10)).Decode(&in) != nil || (in.Direction != "in" && in.Direction != "out") {
			fail(w, 400, "invalid body")
			return false
		}
		plate, token := normPlate(in.Plate), strings.TrimSpace(in.Token)
		if token != "" && plate == "" {
			// A shared pass must not open the gate for another truck: the plate read at the gate is always required.
			fail(w, 400, "plate required")
			return false
		}
		var cands []*Visit
		for _, v := range c.st.Visits {
			if (token != "" && v.Pass == token) || (token == "" && plate != "" && v.Plate == plate) {
				cands = append(cands, v)
			}
		}
		ev := GateEvent{ID: len(c.st.Events) + 1, At: now, Plate: plate, Direction: in.Direction}
		extra := map[string]any{}
		decide := func(v *Visit, decision string, minutes int) bool {
			ev.Decision, ev.Minutes = decision, minutes
			if v != nil {
				ev.Visit, ev.Plate = v.ID, v.Plate
			}
			if n := len(c.st.Events); n > 0 {
				ev.Prev = c.st.Events[n-1].Hash
			}
			ev.Hash = eventHash(ev)
			c.st.Events = append(c.st.Events, ev)
			if len(c.st.Events) > 20000 {
				c.st.Events = c.st.Events[len(c.st.Events)-20000:]
			}
			resp := map[string]any{"decision": decision, "minutes": minutes, "visit": v, "event": ev}
			for k, x := range extra {
				resp[k] = x
			}
			if v != nil {
				// The gate officer compares this with the driver's document instead of face recognition (GDPR, biometrics).
				if d := c.driver(v.Driver, v.Carrier); d != nil {
					resp["driver"] = map[string]string{"name": d.Name, "docType": d.DocType, "docLast4": d.DocLast4, "licence": d.Licence}
				}
				if co := c.company(v.Carrier); co != nil {
					resp["company"] = co.Name
				}
			}
			writeJSON(w, 200, resp)
			return true
		}
		if in.Direction == "out" {
			for _, v := range cands {
				if v.Status == "in" {
					v.Status = "out"
					rc := &Receipt{In: v.InAt, Out: now, Minutes: int(now.Sub(v.InAt) / time.Minute), OnTime: !v.Late, Allowed: allowedStay[v.Cargo]}
					if rc.Minutes > rc.Allowed {
						rc.Overstay = rc.Minutes - rc.Allowed
					}
					rc.Delay = newDelayReview(v, now)
					if d := c.driver(v.Driver, v.Carrier); d != nil {
						rc.DriverName = d.Name
					}
					v.Receipt = rc
					v.History = append(v.History, Change{now, "gate", "exit, receipt issued"})
					return decide(v, "EXIT", 0)
				}
			}
			return decide(nil, "NOT_INSIDE", 0)
		}
		// Prefer an active booking, then the window nearest to now.
		if token != "" && len(cands) > 0 && cands[0].Plate != plate {
			c.incident(cands[0], "pass_used_on_other_plate", plate, now)
			return decide(cands[0], "WRONG_PLATE", 0)
		}
		var best *Visit
		rank := func(v *Visit) int {
			if active(v.Status) {
				return 0
			}
			return 1
		}
		for _, v := range cands {
			if best == nil || rank(v) < rank(best) || (rank(v) == rank(best) && absDur(now.Sub(v.From)) < absDur(now.Sub(best.From))) {
				best = v
			}
		}
		switch {
		case best == nil:
			return decide(nil, "NOT_FOUND", 0)
		case best.Status == "in":
			return decide(best, "ALREADY_INSIDE", 0)
		case best.Status == "cancelled" || best.Status == "out":
			return decide(best, "NO_ACTIVE_BOOKING", 0)
		case best.Status == "noshow":
			return decide(best, "LATE", int(now.Sub(best.To)/time.Minute))
		case best.Status == "booked":
			return decide(best, "NOT_ACCREDITED", 0)
		case now.Before(best.From.Add(-slotGrace)):
			extra["parking"] = callInParking
			return decide(best, "EARLY", int(best.From.Add(-slotGrace).Sub(now)/time.Minute)+1)
		case now.After(best.To.Add(slotGrace)):
			return decide(best, "LATE", int(now.Sub(best.To)/time.Minute))
		}
		drv := c.driver(best.Driver, best.Carrier)
		if drv != nil && drv.Blocked {
			return decide(best, "BLOCKED", 0)
		}
		// Identity binding: the officer types what the document and the trailer plate show; nothing is recorded until they match.
		doc, trailer := normPlate(in.DocLast4), normPlate(in.Trailer)
		seal := normPlate(in.Seal)
		if doc == "" || (best.Trailer != "" && trailer == "") || (best.NetKg > 0 && in.GrossKg <= 0) || (best.Sealed && seal == "") {
			needs := []string{"docLast4", "trailer"}
			if best.NetKg > 0 {
				needs = append(needs, "grossKg")
			}
			if best.Sealed {
				needs = append(needs, "seal")
			}
			extra["needs"] = needs
			ev.Decision = "CHECK_DOCUMENT"
			resp := map[string]any{"decision": "CHECK_DOCUMENT", "visit": best, "needs": extra["needs"]}
			if drv != nil {
				resp["driver"] = map[string]string{"name": drv.Name, "docType": drv.DocType, "licence": drv.Licence}
			}
			if co := c.company(best.Carrier); co != nil {
				resp["company"] = co.Name
			}
			writeJSON(w, 200, resp)
			return false
		}
		if drv == nil || doc != drv.DocLast4 {
			c.incident(best, "wrong_driver", doc, now)
			return decide(best, "WRONG_DRIVER", 0)
		}
		if best.Trailer != "" && trailer != best.Trailer {
			c.incident(best, "wrong_trailer", trailer, now)
			return decide(best, "WRONG_TRAILER", 0)
		}
		if best.Sealed && c.sealHash(seal) != best.SealHash {
			c.incident(best, "seal_mismatch", seal, now)
			return decide(best, "SEAL_MISMATCH", 0)
		}
		if best.NetKg > 0 && !weightMatches(best.Body, best.NetKg, in.GrossKg) {
			c.incident(best, "weight_mismatch", fmt.Sprintf("%d kg", in.GrossKg), now)
			return decide(best, "WEIGHT_MISMATCH", 0)
		}
		score, reasons := c.visitRisk(best)
		best.Inspect, best.InspectP = drawInspection(score)
		extra["risk"], extra["riskReasons"], extra["inspect"], extra["inspectProbability"] = score, reasons, best.Inspect, best.InspectP
		best.Status = "in"
		best.Park, best.ParkUntil = "", time.Time{}
		best.InAt = now
		best.StayUntil = now.Add(time.Duration(allowedStay[best.Cargo]) * time.Minute)
		best.Late = now.After(best.To)
		best.History = append(best.History, Change{now, "gate", fmt.Sprintf("entry · inspection %v (p=%.2f)", best.Inspect, best.InspectP)})
		return decide(best, "ADMIT", 0)
	})

	handle("POST /api/cab/delay/{id}", "carrier dispatcher", c.delayAction)
	handle("POST /api/cab/parking/{id}", "carrier dispatcher", c.parkingAction)
	handle("GET /api/cab/parking", "carrier dispatcher gate terminal", func(w http.ResponseWriter, _ *http.Request, _ role, _ time.Time) bool {
		writeJSON(w, 200, map[string]int{"spaces": c.parkingSpaces(), "used": c.parkingUsed()})
		return false
	})
	handle("POST /api/cab/parking", "dispatcher", func(w http.ResponseWriter, r *http.Request, _ role, _ time.Time) bool {
		var in struct {
			Spaces int `json:"spaces"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&in) != nil || in.Spaces < 0 || in.Spaces > 500 {
			fail(w, 400, "spaces must be 0-500")
			return false
		}
		c.st.ParkSpaces = &in.Spaces
		writeJSON(w, 200, map[string]int{"spaces": c.parkingSpaces(), "used": c.parkingUsed()})
		return true
	})
	handle("GET /api/cab/audit", "dispatcher", func(w http.ResponseWriter, _ *http.Request, _ role, _ time.Time) bool {
		ok, n := chainIntact(c.st.Events)
		writeJSON(w, 200, map[string]any{"intact": ok, "events": n})
		return false
	})
	handle("GET /api/cab/events", "dispatcher gate", func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
		day := dayOf(r, now)
		out := []GateEvent{}
		for _, e := range c.st.Events {
			if !e.At.Before(day) && e.At.Before(day.Add(24*time.Hour)) {
				out = append(out, e)
			}
		}
		if r.URL.Query().Get("format") == "csv" {
			if who.Kind != "dispatcher" {
				fail(w, 401, "unauthorised")
				return false
			}
			// Same schema as forecast.html imports: timestamp, access, direction, vehicle.
			w.Header().Set("Content-Type", "text/csv; charset=utf-8")
			w.Header().Set("Content-Disposition", `attachment; filename="in-out.csv"`)
			cw := csv.NewWriter(w)
			_ = cw.Write([]string{"timestamp", "access", "direction", "vehicle"})
			for _, e := range out {
				if e.Decision == "ADMIT" || e.Decision == "EXIT" {
					_ = cw.Write([]string{e.At.Format(time.RFC3339), gateName, e.Direction, "truck"})
				}
			}
			cw.Flush()
			return false
		}
		writeJSON(w, 200, out)
		return false
	})

	handle("GET /api/cab/load", "carrier dispatcher gate terminal", func(w http.ResponseWriter, r *http.Request, _ role, now time.Time) bool {
		day := dayOf(r, now)
		type cell struct {
			Terminal string    `json:"terminal"`
			Hour     time.Time `json:"hour"`
			Booked   int       `json:"booked"`
			Capacity int       `json:"capacity"`
		}
		out := []cell{}
		for _, t := range []string{"central", "navarra", "west"} {
			for h := 0; h < 24; h++ {
				hour := day.Add(time.Duration(h) * time.Hour)
				out = append(out, cell{t, hour, c.booked(t, hour, ""), c.capacity(t, hour)})
			}
		}
		writeJSON(w, 200, out)
		return false
	})

	handle("POST /api/cab/capacity", "dispatcher", func(w http.ResponseWriter, r *http.Request, _ role, _ time.Time) bool {
		var in struct {
			Terminal string    `json:"terminal"`
			Hour     time.Time `json:"hour"`
			Capacity int       `json:"capacity"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<10)).Decode(&in) != nil || defaultCapacity[in.Terminal] == 0 ||
			in.Capacity < 0 || in.Capacity > 50 || !in.Hour.Equal(in.Hour.Truncate(time.Hour)) {
			fail(w, 400, "invalid capacity")
			return false
		}
		c.st.Capacity[capKey(in.Terminal, in.Hour)] = in.Capacity
		writeJSON(w, 200, map[string]any{"terminal": in.Terminal, "hour": in.Hour.UTC(), "capacity": in.Capacity})
		return true
	})

	handle("GET /api/cab/messages", "carrier dispatcher terminal", func(w http.ResponseWriter, _ *http.Request, who role, _ time.Time) bool {
		out := []CabMessage{}
		for _, m := range c.st.Messages {
			if who.Kind == "dispatcher" || m.To == "all" || m.To == who.Carrier {
				out = append(out, m)
			}
		}
		writeJSON(w, 200, out)
		return false
	})
	handle("POST /api/cab/messages", "dispatcher", func(w http.ResponseWriter, r *http.Request, _ role, now time.Time) bool {
		var in struct {
			To   string `json:"to"`
			Text string `json:"text"`
		}
		text := ""
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in) == nil {
			text = strings.TrimSpace(in.Text)
		}
		if text == "" || len([]rune(text)) > 500 || in.To == "" || len(in.To) > 40 {
			fail(w, 400, "invalid message")
			return false
		}
		m := CabMessage{ID: len(c.st.Messages) + 1, At: now, To: in.To, Text: text}
		c.st.Messages = append(c.st.Messages, m)
		if len(c.st.Messages) > 2000 {
			c.st.Messages = c.st.Messages[len(c.st.Messages)-2000:]
		}
		writeJSON(w, 201, m)
		return true
	})

	// One-time registration: the carrier keeps its company, drivers and vehicles; the port approves the company.
	handle("GET /api/cab/register", "carrier dispatcher", func(w http.ResponseWriter, _ *http.Request, who role, now time.Time) bool {
		out := map[string]any{"companies": []*Company{}, "drivers": []*Driver{}, "vehicles": []*Vehicle{}}
		var cos []*Company
		var ds []*Driver
		var vs []*Vehicle
		for _, x := range c.st.Companies {
			if who.Kind == "dispatcher" || x.ID == who.Carrier {
				cos = append(cos, x)
			}
		}
		for _, x := range c.st.Drivers {
			if who.Kind == "dispatcher" || x.Carrier == who.Carrier {
				checkDriver(x, now)
				ds = append(ds, x)
			}
		}
		for _, x := range c.st.Vehicles {
			if who.Kind == "dispatcher" || x.Carrier == who.Carrier {
				checkVehicle(x, now)
				vs = append(vs, x)
			}
		}
		if cos != nil {
			out["companies"] = cos
		}
		if ds != nil {
			out["drivers"] = ds
		}
		if vs != nil {
			out["vehicles"] = vs
		}
		writeJSON(w, 200, out)
		return false
	})
	handle("POST /api/cab/register/{kind}", "carrier dispatcher", func(w http.ResponseWriter, r *http.Request, who role, now time.Time) bool {
		kind := r.PathValue("kind")
		body := http.MaxBytesReader(w, r.Body, 4<<10)
		switch {
		case kind == "company" && who.Kind == "carrier":
			var in Company
			if json.NewDecoder(body).Decode(&in) != nil || len([]rune(strings.TrimSpace(in.Name))) < 3 || len(in.Name) > 80 || len(normPlate(in.VAT)) < 8 || len(in.VAT) > 20 || len(in.Country) != 2 {
				fail(w, 400, "invalid company")
				return false
			}
			co := c.company(who.Carrier)
			if co == nil {
				co = &Company{ID: who.Carrier}
				c.st.Companies = append(c.st.Companies, co)
			}
			co.Name, co.VAT, co.Country, co.Status, co.Updated = strings.TrimSpace(in.Name), normPlate(in.VAT), strings.ToUpper(in.Country), "pending", now
			writeJSON(w, 200, co)
		case kind == "approve" && who.Kind == "dispatcher":
			var in struct {
				Company string `json:"company"`
				Driver  string `json:"driver"`
				Vehicle string `json:"vehicle"`
				Status  string `json:"status"`
			}
			if json.NewDecoder(body).Decode(&in) != nil || (in.Status != "approved" && in.Status != "rejected") {
				fail(w, 400, "invalid approval")
				return false
			}
			ok := in.Status == "approved"
			switch {
			case in.Company != "":
				co := c.company(in.Company)
				if co == nil {
					fail(w, 404, "not found")
					return false
				}
				co.Status, co.Updated = in.Status, now
				writeJSON(w, 200, co)
			case in.Driver != "":
				var d *Driver
				for _, x := range c.st.Drivers {
					if x.ID == in.Driver {
						d = x
					}
				}
				if d == nil {
					fail(w, 404, "not found")
					return false
				}
				d.Approved = ok
				checkDriver(d, now)
				if !ok {
					d.Status = "rejected"
				}
				writeJSON(w, 200, d)
			case in.Vehicle != "":
				var v *Vehicle
				for _, x := range c.st.Vehicles {
					if x.ID == in.Vehicle {
						v = x
					}
				}
				if v == nil {
					fail(w, 404, "not found")
					return false
				}
				v.Approved = ok
				checkVehicle(v, now)
				if !ok {
					v.Status = "rejected"
				}
				writeJSON(w, 200, v)
			default:
				fail(w, 400, "invalid approval")
				return false
			}
		case kind == "driver" && who.Kind == "carrier":
			var in struct {
				Name          string    `json:"name"`
				DocType       string    `json:"docType"`
				DocNumber     string    `json:"docNumber"`
				Licence       string    `json:"licence"`
				LicenceExpiry time.Time `json:"licenceExpiry"`
				Lang          string    `json:"lang"`
			}
			if json.NewDecoder(body).Decode(&in) != nil || len(in.Name) > 60 || len(in.DocNumber) > 20 || len(in.Lang) > 5 {
				fail(w, 400, "invalid driver")
				return false
			}
			d := &Driver{ID: c.nextID("D"), Carrier: who.Carrier, Name: strings.TrimSpace(in.Name), DocType: strings.ToUpper(in.DocType),
				DocLast4: last4(in.DocNumber), DocHash: c.docHash(in.DocNumber), Licence: strings.ToUpper(in.Licence), LicenceExp: in.LicenceExpiry, Lang: in.Lang}
			if c.count(who.Carrier, "driver") >= maxPerCarrier {
				fail(w, 409, "limit reached")
				return false
			}
			checkDriver(d, now)
			c.st.Drivers = append(c.st.Drivers, d)
			writeJSON(w, 201, d)
		case kind == "vehicle" && who.Kind == "carrier":
			var in struct {
				Plate           string    `json:"plate"`
				Trailer         string    `json:"trailer"`
				Body            string    `json:"body"`
				ITVExpiry       time.Time `json:"itvExpiry"`
				InsuranceExpiry time.Time `json:"insuranceExpiry"`
				ADR             bool      `json:"adr"`
			}
			if json.NewDecoder(body).Decode(&in) != nil {
				fail(w, 400, "invalid vehicle")
				return false
			}
			if c.count(who.Carrier, "vehicle") >= maxPerCarrier {
				fail(w, 409, "limit reached")
				return false
			}
			plate := normPlate(in.Plate)
			// One registered tractor plate belongs to one company; a second claim goes to the port as a conflict.
			for _, x := range c.st.Vehicles {
				if x.Plate == plate && x.Status != "rejected" {
					fail(w, 409, "conflict")
					return false
				}
			}
			v := &Vehicle{ID: c.nextID("T"), Carrier: who.Carrier, Plate: plate, Trailer: normPlate(in.Trailer), Body: in.Body,
				ITVExp: in.ITVExpiry, InsExp: in.InsuranceExpiry, ADR: in.ADR}
			checkVehicle(v, now)
			c.st.Vehicles = append(c.st.Vehicles, v)
			writeJSON(w, 201, v)
		default:
			fail(w, 404, "unknown registration")
			return false
		}
		return true
	})

	// Punctuality by company, as published to hauliers at HHLA and in Asian port dashboards.
	handle("GET /api/cab/stats", "carrier dispatcher", func(w http.ResponseWriter, _ *http.Request, who role, _ time.Time) bool {
		type row struct {
			Carrier   string  `json:"carrier"`
			Visits    int     `json:"visits"`
			OnTime    int     `json:"onTime"`
			Late      int     `json:"late"`
			NoShow    int     `json:"noShow"`
			Cancelled int     `json:"cancelled"`
			Turnround float64 `json:"turnroundMinutes"`
			Overstays int     `json:"overstays"`
			Points    int     `json:"delayPoints"`
			Risk      int     `json:"risk"`
			// Plan versus actual (T-0042): entries before the slot start (inside the grace), mean signed and absolute
			// deviation of the entry from the slot start, and visits moved to another hour at least once.
			Early     int     `json:"early"`
			Deviation float64 `json:"deviationMinutes"`
			AbsDev    float64 `json:"absDeviationMinutes"`
			Rebooked  int     `json:"rebooked"`
		}
		byCarrier := map[string]*row{}
		turns, entered := map[string]int{}, map[string]int{}
		for _, v := range c.st.Visits {
			if who.Kind == "carrier" && v.Carrier != who.Carrier {
				continue
			}
			x := byCarrier[v.Carrier]
			if x == nil {
				x = &row{Carrier: v.Carrier}
				byCarrier[v.Carrier] = x
			}
			x.Visits++
			switch {
			case v.Status == "noshow":
				x.NoShow++
			case v.Status == "cancelled":
				x.Cancelled++
			case (v.Status == "in" || v.Status == "out") && v.Late:
				x.Late++
			case v.Status == "in" || v.Status == "out":
				x.OnTime++
			}
			for _, h := range v.History {
				if strings.HasPrefix(h.What, "moved ") {
					x.Rebooked++
					break
				}
			}
			if !v.InAt.IsZero() {
				d := v.InAt.Sub(v.From).Minutes()
				x.Deviation += d
				x.AbsDev += math.Abs(d)
				entered[v.Carrier]++
				if d < 0 {
					x.Early++
				}
			}
			if v.Receipt != nil {
				x.Turnround += float64(v.Receipt.Minutes)
				turns[v.Carrier]++
				if p := pointsLost(v); p > 0 {
					x.Overstays++
					x.Points += p
				}
			}
		}
		out := []*row{}
		for k, x := range byCarrier {
			if turns[k] > 0 {
				x.Turnround /= float64(turns[k])
			}
			if n := float64(entered[k]); n > 0 {
				x.Deviation, x.AbsDev = math.Round(10*x.Deviation/n)/10, math.Round(10*x.AbsDev/n)/10
			}
			x.Risk = c.riskOf(func(v *Visit) bool { return v.Carrier == k }, func(i Incident) bool { return i.Carrier == k }).Risk
			out = append(out, x)
		}
		sort.Slice(out, func(i, j int) bool { return out[i].Carrier < out[j].Carrier })
		writeJSON(w, 200, out)
		return false
	})

	// Ratings behind the random inspection draw: drivers, vehicles and companies with reasons.
	handle("GET /api/cab/ratings", "carrier dispatcher", func(w http.ResponseWriter, _ *http.Request, who role, _ time.Time) bool {
		type row struct {
			Kind    string   `json:"kind"`
			ID      string   `json:"id"`
			Label   string   `json:"label"`
			Carrier string   `json:"carrier"`
			Risk    int      `json:"risk"`
			Reliab  int      `json:"reliability"`
			Reasons []string `json:"reasons"`
			Blocked bool     `json:"blocked,omitempty"`
		}
		out := []row{}
		mine := func(carrier string) bool { return who.Kind == "dispatcher" || carrier == who.Carrier }
		for _, co := range c.st.Companies {
			if mine(co.ID) {
				r := c.riskOf(func(v *Visit) bool { return v.Carrier == co.ID }, func(i Incident) bool { return i.Carrier == co.ID })
				out = append(out, row{"company", co.ID, co.Name, co.ID, r.Risk, c.reliability(func(v *Visit) bool { return v.Carrier == co.ID }), r.Reasons, false})
			}
		}
		for _, d := range c.st.Drivers {
			if mine(d.Carrier) {
				r := c.riskOf(func(v *Visit) bool { return v.Driver == d.ID }, func(i Incident) bool { return i.Driver == d.ID })
				out = append(out, row{"driver", d.ID, d.Name, d.Carrier, r.Risk, c.reliability(func(v *Visit) bool { return v.Driver == d.ID }), r.Reasons, d.Blocked})
			}
		}
		for _, t := range c.st.Vehicles {
			if mine(t.Carrier) {
				r := c.riskOf(func(v *Visit) bool { return v.Vehicle == t.ID }, func(i Incident) bool { return i.Vehicle == t.ID })
				out = append(out, row{"vehicle", t.ID, t.Plate, t.Carrier, r.Risk, c.reliability(func(v *Visit) bool { return v.Vehicle == t.ID }), r.Reasons, false})
			}
		}
		sort.Slice(out, func(i, j int) bool { return out[i].Risk > out[j].Risk })
		writeJSON(w, 200, out)
		return false
	})

	// The dispatcher can restore the synthetic demo day before a presentation.
	handle("POST /api/cab/reset", "dispatcher", func(w http.ResponseWriter, r *http.Request, _ role, _ time.Time) bool {
		if _, demo := demoRoles[r.Header.Get("X-Role-Code")]; demo && !c.sandbox {
			fail(w, http.StatusForbidden, "not available in the open demo")
			return false
		}
		c.st.Visits, c.st.Events, c.st.Messages, c.st.Capacity, c.st.Seq = nil, nil, nil, map[string]int{}, 0
		c.st.Companies, c.st.Drivers, c.st.Vehicles, c.st.Incidents = nil, nil, nil, nil
		c.seed()
		if c.sandbox {
			c.seedSandboxExtras()
		}
		writeJSON(w, 200, map[string]int{"visits": len(c.st.Visits)})
		return true
	})
}

func absDur(d time.Duration) time.Duration {
	if d < 0 {
		return -d
	}
	return d
}
