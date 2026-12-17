package main

import (
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Open demo sandboxes (T-0046). While PORTLAB_OPEN_DEMO=1, a request signed with a demo code goes to the caller's own
// sandbox, chosen by X-Demo-Box (or ?box= for a shared link): a full synthetic port day held in memory, shared by all
// roles in that browser and by anyone who opens its link, and invisible to everyone else. Real role codes keep
// reaching the real data, which demo visitors can no longer touch.

const (
	maxBoxes = 300
	boxIdle  = 12 * time.Hour
)

var boxID = regexp.MustCompile(`^[A-Za-z0-9_-]{12,64}$`)

type demoBox struct {
	cab  *cabinet
	mux  *http.ServeMux
	used time.Time
}

type demoRouter struct {
	cab    *cabinet
	real   *http.ServeMux
	origin string
	now    func() time.Time
	mu     sync.Mutex
	boxes  map[string]*demoBox
}

func newDemoRouter(real *cabinet) *demoRouter {
	d := &demoRouter{cab: real, real: http.NewServeMux(), origin: real.origin, now: real.now, boxes: map[string]*demoBox{}}
	real.routes(d.real)
	return d
}

// box returns the sandbox for id, creating it and dropping idle or least recently used ones past the limit.
func (d *demoRouter) box(id string) (*demoBox, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	now := d.now()
	for k, b := range d.boxes {
		if now.Sub(b.used) > boxIdle {
			delete(d.boxes, k)
		}
	}
	if b := d.boxes[id]; b != nil {
		b.used = now
		return b, nil
	}
	if len(d.boxes) >= maxBoxes {
		oldest := ""
		for k, b := range d.boxes {
			if oldest == "" || b.used.Before(d.boxes[oldest].used) {
				oldest = k
			}
		}
		delete(d.boxes, oldest)
	}
	cab, err := newCabinet("", map[string]role{}, d.origin, d.now)
	if err != nil {
		return nil, err
	}
	cab.sandbox = true
	cab.seedSandboxExtras()
	b := &demoBox{cab: cab, mux: http.NewServeMux(), used: now}
	cab.routes(b.mux)
	d.boxes[id] = b
	return b, nil
}

func (d *demoRouter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// One preflight answer for every account path: pages send X-Demo-Box even to /config.
	if r.Method == http.MethodOptions {
		d.cab.cors(w, r)
		w.WriteHeader(http.StatusNoContent)
		return
	}
	id := r.Header.Get("X-Demo-Box")
	if id == "" {
		id = r.URL.Query().Get("box")
	}
	code := r.Header.Get("X-Role-Code")
	_, demo := demoRoles[code]
	// Old pages without a box id still work: they share one public sandbox, never the real data.
	if openDemo() && demo && id == "" {
		id = "public-shared-sandbox"
	}
	if openDemo() && demo && !boxID.MatchString(id) {
		fail(w, 400, "box")
		return
	}
	// ponytail: any visitor can create sandboxes and push the least recently used out; a per-IP quota if that bites.
	if openDemo() && boxID.MatchString(id) && (demo || code == "") && strings.HasPrefix(r.URL.Path, "/api/cab/") {
		b, err := d.box(id)
		if err != nil {
			fail(w, 500, "sandbox")
			return
		}
		b.mux.ServeHTTP(w, r)
		return
	}
	d.real.ServeHTTP(w, r)
}

func (d *demoRouter) routes(mux *http.ServeMux) {
	for _, m := range []string{"GET", "POST", "OPTIONS"} {
		mux.Handle(m+" /api/cab/", d)
	}
}
