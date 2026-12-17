package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestAuthenticatedDeduplicatedJournalAndAlertQueue(t *testing.T) {
	dir := t.TempDir()
	h := &Hub{journal: filepath.Join(dir, "events.jsonl"), alerts: make(chan Event, 3)}
	key := strings.Repeat("x", 36)
	handler := routes(h, dir, key, true)
	sync := func(header string) int {
		payload := Sync{Session: "run", Events: []Event{{ID: 1, Type: "road", Title: "Via tancada"}, {ID: 2, Type: "radio", Title: "Missatge rebut"}}}
		body, _ := json.Marshal(payload)
		req := httptest.NewRequest(http.MethodPost, "/api/sync", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+header)
		res := httptest.NewRecorder()
		handler.ServeHTTP(res, req)
		if strings.Contains(res.Body.String(), "commands") {
			t.Fatal("remote-control response still exposed")
		}
		return res.Code
	}
	if sync("wrong") != 401 || sync(key) != 200 || sync(key) != 200 {
		t.Fatal("sync status mismatch")
	}
	if len(h.alerts) != 1 {
		t.Fatal("an alert was lost, replayed or sent for a radio event")
	}
	raw, err := os.ReadFile(h.journal)
	if err != nil || bytes.Count(raw, []byte("\n")) != 2 {
		t.Fatalf("journal replay: %v", err)
	}
}

func TestBotOnlySendsAlerts(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	replies := make(chan string, 1)
	rpc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/botfake/sendMessage" {
			t.Errorf("unexpected Telegram route %s", r.URL.Path)
		}
		var request map[string]string
		_ = json.NewDecoder(r.Body).Decode(&request)
		if request["chat_id"] != "7" {
			t.Error("wrong destination")
		}
		replies <- request["text"]
		_, _ = w.Write([]byte(`{"ok":true,"result":{"message_id":123}}`))
		cancel()
	}))
	defer rpc.Close()
	events := make(chan Event, 1)
	events <- Event{T: 60, Type: "road", Title: "Via tancada", Detail: "OSM 123"}
	Bot{token: "fake", chat: "7", base: rpc.URL, client: rpc.Client()}.sendAlerts(ctx, events)
	select {
	case msg := <-replies:
		if !strings.Contains(msg, "SIMULATION") || !strings.Contains(msg, "08:01") {
			t.Fatal(msg)
		}
	default:
		t.Fatal("no alert received")
	}
}

func TestWeatherAlertSelection(t *testing.T) {
	cases := []struct {
		event Event
		want  bool
	}{
		{Event{Type: "weather", Title: "Actualització meteorològica", Detail: "23/31 km/h · 8.0 km"}, true},
		{Event{Type: "weather", Title: "Actualització meteorològica", Detail: "12/30 km/h · 9.0 km"}, true},
		{Event{Type: "weather", Title: "Actualització meteorològica", Detail: "16/16 km/h · 10.0 km"}, false},
		{Event{Type: "weather", Title: "Previsió anunciada", Detail: "08:40:00–09:15:00 · 31 km/h"}, true},
		{Event{Type: "weather", Title: "Nivell d’alerta", Detail: "Central quay yard · vermell"}, false},
		{Event{Type: "weather", Title: "Actualització de vent", Detail: "24 km/h · entrada d’escenari"}, true},
	}
	for _, c := range cases {
		if got := isAlert(c.event); got != c.want {
			t.Errorf("%s %q: got %v", c.event.Title, c.event.Detail, got)
		}
	}
}
