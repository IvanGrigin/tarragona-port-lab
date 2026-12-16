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
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

type Command struct {
	ID       uint64 `json:"id"`
	Vehicle  string `json:"vehicle"`
	Action   string `json:"action"`
	Priority int    `json:"priority"`
	Terminal string `json:"terminal"`
	Note     string `json:"note"`
	Latency  int    `json:"latency"`
}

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
	Ack     uint64   `json:"ack"`
}

type Hub struct {
	sync.Mutex
	summary snapshot
	recent  []Event
	pending []Command
	seq     uint64
	fresh   time.Time
	journal string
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

func (h *Hub) apply(in Sync) ([]Command, error) {
	h.Lock()
	defer h.Unlock()
	if err := h.appendEvents(in.Events); err != nil {
		return nil, err
	}
	h.summary, h.fresh = in.Summary, time.Now()
	for _, e := range in.Events {
		h.recent = append(h.recent, e)
		if len(h.recent) > 24 {
			h.recent = h.recent[1:]
		}
	}
	i := 0
	for i < len(h.pending) && h.pending[i].ID <= in.Ack {
		i++
	}
	h.pending = append([]Command(nil), h.pending[i:]...)
	return append([]Command{}, h.pending...), nil
}

func (h *Hub) enqueue(c Command) (Command, error) {
	h.Lock()
	defer h.Unlock()
	if len(h.pending) >= 70 {
		return c, errors.New("radio queue full")
	}
	h.seq++
	c.ID = h.seq
	h.pending = append(h.pending, c)
	return c, nil
}

func auth(header, key string) bool {
	provided, ok := strings.CutPrefix(header, "Bearer ")
	return len(key) >= 32 && ok && subtle.ConstantTimeCompare([]byte(provided), []byte(key)) == 1
}

func routes(h *Hub, dir, key string, telegram bool) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintln(w, `{"ok":true}`)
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
		commands, err := h.apply(payload)
		if err != nil {
			log.Print("journal write failed")
			http.Error(w, "recording unavailable", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"commands": commands, "telegram": telegram})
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
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; connect-src 'self'")
		if strings.HasSuffix(r.URL.Path, ".jpg") || strings.HasSuffix(r.URL.Path, ".js") || strings.HasSuffix(r.URL.Path, ".css") {
			w.Header().Set("Cache-Control", "public, max-age=900")
		}
		static.ServeHTTP(w, r)
	})
	return mux
}

var vehicleID = regexp.MustCompile(`^TG-[0-9]{3,4}$`)

func parseCommand(text string) (Command, error) {
	fields := strings.Fields(text)
	bad := errors.New("valid commands: /priority TG-001 90, /route TG-001 central, /hold TG-001, /resume TG-001, /reroute TG-001, /note TG-001 text")
	if len(fields) < 2 || !vehicleID.MatchString(fields[1]) {
		return Command{}, bad
	}
	c := Command{Vehicle: fields[1], Latency: 12}
	switch fields[0] {
	case "/priority":
		if len(fields) != 3 {
			return c, bad
		}
		n, err := strconv.Atoi(fields[2])
		if err != nil || n < 0 || n > 100 {
			return c, bad
		}
		c.Action, c.Priority = "priority", n
	case "/route":
		if len(fields) != 3 || (fields[2] != "west" && fields[2] != "central" && fields[2] != "navarra") {
			return c, bad
		}
		c.Action, c.Terminal = "redirect", fields[2]
	case "/hold", "/resume", "/reroute":
		if len(fields) != 2 {
			return c, bad
		}
		c.Action = strings.TrimPrefix(fields[0], "/")
	case "/note":
		c.Action, c.Note = "message", strings.Join(fields[2:], " ")
		if len(c.Note) == 0 || len(c.Note) > 160 {
			return c, bad
		}
	default:
		return c, bad
	}
	return c, nil
}

type Bot struct {
	token  string
	admin  int64
	base   string
	client *http.Client
	hub    *Hub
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

func (bot Bot) reply(text string) string {
	switch text {
	case "/start", "/help":
		return "Tarragona Port Lab\n/status · /log · /priority TG-001 90 · /route TG-001 central · /hold TG-001 · /resume TG-001 · /reroute TG-001 · /note TG-001 text"
	case "/status":
		bot.hub.Lock()
		defer bot.hub.Unlock()
		if bot.hub.fresh.IsZero() {
			return "No linked browser shift yet."
		}
		s := bot.hub.summary
		return fmt.Sprintf("Shift %+d min · %d completed · %d active · peak queue %d · %.1f km\nLast sync %s ago",
			s.Time/60, s.Done, s.Active, s.MaxQ, s.Km, time.Since(bot.hub.fresh).Round(time.Second))
	case "/log":
		bot.hub.Lock()
		defer bot.hub.Unlock()
		items := bot.hub.recent
		if len(items) == 0 {
			return "No synced events."
		}
		if len(items) > 6 {
			items = items[len(items)-6:]
		}
		rows := []string{"Recent shift events"}
		for _, e := range items {
			rows = append(rows, fmt.Sprintf("%02d:%02d · %s %s", 8+int(e.T)/3600, int(e.T)/60%60, e.Vehicle, e.Title))
		}
		return strings.Join(rows, "\n")
	default:
		c, err := parseCommand(text)
		if err != nil {
			return err.Error()
		}
		c, err = bot.hub.enqueue(c)
		if err != nil {
			return err.Error()
		}
		return fmt.Sprintf("Queued #%d for the linked shift. Radio latency begins when the browser receives it.", c.ID)
	}
}

func (bot Bot) poll(ctx context.Context) {
	var offset int64
	for ctx.Err() == nil {
		var batch []struct {
			ID      int64 `json:"update_id"`
			Message struct {
				Text string `json:"text"`
				Chat struct {
					ID   int64  `json:"id"`
					Type string `json:"type"`
				} `json:"chat"`
				From struct {
					ID int64 `json:"id"`
				} `json:"from"`
			} `json:"message"`
		}
		if err := bot.call(ctx, "getUpdates", map[string]any{"offset": offset, "timeout": 25, "allowed_updates": []string{"message"}}, &batch); err != nil {
			select {
			case <-ctx.Done():
				return
			case <-time.After(5 * time.Second):
			}
			continue
		}
		for _, update := range batch {
			offset = update.ID + 1
			m := update.Message
			if m.Chat.Type != "private" || m.Chat.ID != bot.admin || m.From.ID != bot.admin || !strings.HasPrefix(m.Text, "/") {
				continue
			}
			_ = bot.call(ctx, "sendMessage", map[string]any{"chat_id": bot.admin, "text": bot.reply(strings.TrimSpace(m.Text))}, nil)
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
	h := &Hub{journal: os.Getenv("PORTLAB_JOURNAL"), seq: uint64(time.Now().Unix()) << 12}
	token := os.Getenv("TELEGRAM_BOT_TOKEN")
	admin, _ := strconv.ParseInt(os.Getenv("TELEGRAM_ADMIN_ID"), 10, 64)
	tg := token != "" && admin > 0
	if tg {
		bot := Bot{token: token, admin: admin, base: "https://api.telegram.org", client: &http.Client{Timeout: 33 * time.Second}, hub: h}
		go bot.poll(ctx)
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
