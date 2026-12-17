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
