package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
)

type Event struct {
	ID      int     `json:"id"`
	T       float64 `json:"t"`
	Type    string  `json:"type"`
	Title   string  `json:"title"`
	Detail  string  `json:"detail"`
	Vehicle string  `json:"vehicle"`
}

type snapshot struct {
	Time   int     `json:"time"`
	Done   int     `json:"done"`
	Active int     `json:"active"`
	MaxQ   int     `json:"maxQueue"`
	Wait   float64 `json:"wait"`
	Km     float64 `json:"km"`
}

type Sync struct {
	Summary snapshot `json:"summary"`
	Events  []Event  `json:"events"`
	Session string   `json:"session"`
}

type Hub struct {
	sync.Mutex
	summary snapshot
	journal string
	alerts  chan Event
	dropped atomic.Uint64
	last    map[string]int
}

func (h *Hub) appendEvents(events []Event) error {
	if len(events) == 0 || h.journal == "" {
		return nil
	}
	if info, err := os.Stat(h.journal); err == nil && info.Size() > 8<<20 {
		if err := os.Rename(h.journal, h.journal+".1"); err != nil {
			return err
		}
	}
	file, err := os.OpenFile(h.journal, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer file.Close()
	enc := json.NewEncoder(file)
	for _, e := range events {
		if err := enc.Encode(e); err != nil {
			return err
		}
	}
	return nil
}

func (h *Hub) apply(in Sync) error {
	h.Lock()
	defer h.Unlock()
	if h.last == nil {
		h.last = make(map[string]int)
	}
	cursor := h.last[in.Session]
	fresh := make([]Event, 0, len(in.Events))
	for _, event := range in.Events {
		if event.ID <= cursor {
			continue
		}
		fresh = append(fresh, event)
		cursor = event.ID
	}
	if err := h.appendEvents(fresh); err != nil {
		return err
	}
	if len(h.last) > 128 {
		clear(h.last)
	}
	h.last[in.Session] = cursor
	h.summary = in.Summary
	for _, event := range fresh {
		if h.alerts == nil || !isAlert(event) {
			continue
		}
		select {
		case h.alerts <- event:
		default:
			h.dropped.Add(1)
		}
	}
	return nil
}

func isAlert(event Event) bool {
	switch event.Title {
	case "Via tancada", "Via reoberta", "Via oberta", "Grua central fora de servei", "Grua central restablerta", "Vaixell endarrerit":
		return event.Type == "road" || event.Type == "resource"
	case "Actualització de vent":
		var wind float64
		_, err := fmt.Sscanf(event.Detail, "%f", &wind)
		return event.Type == "weather" && err == nil && wind >= 20
	case "Actualització meteorològica":
		var wind, gust float64
		_, err := fmt.Sscanf(event.Detail, "%f/%f", &wind, &gust)
		return event.Type == "weather" && err == nil && (wind >= 20 || gust >= 28)
	case "Previsió anunciada":
		return event.Type == "weather"
	default:
		return false
	}
}

func auth(header, key string) bool {
	provided, ok := strings.CutPrefix(header, "Bearer ")
	return len(key) >= 32 && ok && subtle.ConstantTimeCompare([]byte(provided), []byte(key)) == 1
}

func routes(h *Hub, dir, key string, telegram bool) http.Handler {
	mux := http.NewServeMux()
	(&teamDesk{tasks: make(map[string]*Work)}).routes(mux, key)
	team := os.Getenv("PORTLAB_TEAM_CODE")
	newCommentBoard(os.Getenv("PORTLAB_COMMENTS"), team, key, env("PORTLAB_ORIGIN", "https://ivangrigin.github.io")).routes(mux)
	newApproachETA(os.Getenv("GOOGLE_ROUTES_KEY"), "https://routes.googleapis.com", env("PORTLAB_ORIGIN", "https://ivangrigin.github.io")).routes(mux)
	if cab, err := newCabinet(os.Getenv("PORTLAB_CABINET"), parseCodes(os.Getenv("PORTLAB_DISPATCH_CODE"), os.Getenv("PORTLAB_GATE_CODE"), os.Getenv("PORTLAB_CARRIER_CODES")), env("PORTLAB_ORIGIN", "https://ivangrigin.github.io"), time.Now); err == nil {
		newDemoRouter(cab).routes(mux)
	} else {
		log.Printf("cabinet disabled: %v", err)
	}
	newConnectAPI(env("PORTLAB_ORIGIN", "https://ivangrigin.github.io")).routes(mux)
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintln(w, `{"ok":true}`)
	})
	mux.HandleFunc("GET /api/capabilities", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]bool{"alerts": telegram, "comments": len(team) >= 8})
	})
	mux.HandleFunc("POST /api/sync", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if !auth(r.Header.Get("Authorization"), key) {
			http.Error(w, "unauthorised", http.StatusUnauthorized)
			return
		}
		var payload Sync
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 96<<10)).Decode(&payload); err != nil || len(payload.Events) > 150 {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		if len(payload.Session) > 96 {
			http.Error(w, "invalid session", http.StatusBadRequest)
			return
		}
		if err := h.apply(payload); err != nil {
			log.Print("journal write failed")
			http.Error(w, "recording unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"telegram": telegram, "dropped_alerts": h.dropped.Load()})
	})
	static := http.FileServer(http.Dir(dir))
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		name := filepath.Join(dir, filepath.FromSlash(strings.TrimPrefix(r.URL.Path, "/")))
		if info, err := os.Stat(name); err != nil || (info.IsDir() && r.URL.Path != "/") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' https://geoserveis.icgc.cat; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; connect-src 'self'")
		if strings.HasSuffix(r.URL.Path, ".jpg") || strings.HasSuffix(r.URL.Path, ".js") || strings.HasSuffix(r.URL.Path, ".css") {
			w.Header().Set("Cache-Control", "public, max-age=900")
		}
		static.ServeHTTP(w, r)
	})
	return mux
}

type Bot struct {
	token  string
	chat   string
	base   string
	client *http.Client
}

func (bot Bot) call(ctx context.Context, method string, data any, result any) error {
	var buf bytes.Buffer
	if err := json.NewEncoder(&buf).Encode(data); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, bot.base+"/bot"+bot.token+"/"+method, &buf)
	if err != nil {
		return errors.New("invalid Telegram request")
	}
	req.Header.Set("Content-Type", "application/json")
	response, err := bot.client.Do(req)
	if err != nil {
		return errors.New("Telegram connection failed")
	}
	defer response.Body.Close()
	var out struct {
		OK     bool            `json:"ok"`
		Result json.RawMessage `json:"result"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&out) != nil || !out.OK {
		return errors.New("Telegram API rejected request")
	}
	if result != nil {
		return json.Unmarshal(out.Result, result)
	}
	return nil
}

// Outbound-only Telegram adapter. It never polls for updates or interprets messages.
func (bot Bot) sendAlerts(ctx context.Context, events <-chan Event) {
	for {
		select {
		case <-ctx.Done():
			return
		case event := <-events:
			msg := fmt.Sprintf("Tarragona Port Lab · SIMULATION\n%02d:%02d · %s\n%s",
				8+int(event.T)/3600, int(event.T)/60%60, event.Title, event.Detail)
			var receipt struct {
				MessageID int64 `json:"message_id"`
			}
			if err := bot.call(ctx, "sendMessage", map[string]string{"chat_id": bot.chat, "text": msg}, &receipt); err != nil || receipt.MessageID <= 0 {
				log.Printf("Telegram alert failed: event=%d", event.ID)
			} else {
				log.Printf("Telegram accepted alert: event=%d message=%d", event.ID, receipt.MessageID)
			}
			select {
			case <-ctx.Done():
				return
			case <-time.After(time.Second):
			}
		}
	}
}

func env(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	h := &Hub{journal: os.Getenv("PORTLAB_JOURNAL")}
	token := os.Getenv("TELEGRAM_BOT_TOKEN")
	chat := os.Getenv("TELEGRAM_ALERT_CHAT_ID")
	tg := os.Getenv("PORTLAB_ALERTS") == "enabled" && token != "" && chat != ""
	if tg {
		h.alerts = make(chan Event, 32)
		bot := Bot{token: token, chat: chat, base: "https://api.telegram.org", client: &http.Client{Timeout: 12 * time.Second}}
		go bot.sendAlerts(ctx, h.alerts)
	}

	server := &http.Server{Addr: env("PORTLAB_LISTEN", "127.0.0.1:8093"),
		Handler:           routes(h, env("PORTLAB_SITE", "public"), os.Getenv("PORTLAB_KEY"), tg),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 12 * time.Second, WriteTimeout: 12 * time.Second,
		IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16 << 10}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdown)
	}()
	log.Printf("Port Lab listening on %s · telegram configured: %t", server.Addr, tg)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
