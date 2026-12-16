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

func TestBridgeAuthQueueAcknowledgementAndJournal(t *testing.T) {
	dir := t.TempDir()
	h := &Hub{journal: filepath.Join(dir, "events.jsonl")}
	key := strings.Repeat("x", 36)
	handler := routes(h, dir, key, true)
	c, err := parseCommand("/priority TG-001 97")
	if err != nil {
		t.Fatal(err)
	}
	first, err := h.enqueue(c)
	if err != nil {
		t.Fatal(err)
	}
	request := func(key string, ack uint64, events []Event) (int, []Command) {
		t.Helper()
		var result struct{ Commands []Command }
		body, _ := json.Marshal(Sync{Ack: ack, Events: events})
		req := httptest.NewRequest(http.MethodPost, "/api/sync", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+key)
		res := httptest.NewRecorder()
		handler.ServeHTTP(res, req)
		if res.Code == 200 {
			if err := json.Unmarshal(res.Body.Bytes(), &result); err != nil {
				t.Fatal(err)
			}
		}
		return res.Code, result.Commands
	}
	if status, _ := request("wrong", 0, nil); status != 401 {
		t.Fatalf("unauthorised accepted: %d", status)
	}
	for i := 0; i < 2; i++ {
		status, cmds := request(key, 0, nil)
		if status != 200 || len(cmds) != 1 || cmds[0] != first {
			t.Fatalf("command lease lost: %v", cmds)
		}
	}
	status, cmds := request(key, first.ID, []Event{{ID: 1, Title: "radio applied"}})
	if status != 200 || len(cmds) != 0 {
		t.Fatalf("ack failed: %v", cmds)
	}
	raw, err := os.ReadFile(h.journal)
	if err != nil || !bytes.Contains(raw, []byte("radio applied")) {
		t.Fatalf("journal missing: %v", err)
	}
}

func TestBotCommandValidation(t *testing.T) {
	for _, raw := range []string{"/priority TG-001 999", "/route TG-001 reus", "/hold wrong", "/debug TG-001"} {
		if _, err := parseCommand(raw); err == nil {
			t.Fatalf("invalid command accepted: %s", raw)
		}
	}
	b := Bot{hub: &Hub{}}
	if text := b.reply("/route TG-001 navarra"); !strings.HasPrefix(text, "Queued") {
		t.Fatal(text)
	}
	if got := b.hub.pending[0]; got.Terminal != "navarra" || got.Action != "redirect" {
		t.Fatalf("wrong command: %+v", got)
	}
}

func TestTelegramLongPollAcceptsOnlyThePrivateAdmin(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	replies := make(chan string, 1)
	rpc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/botfake/getUpdates":
			fmtBody := `{"ok":true,"result":[
                {"update_id":4,"message":{"text":"/priority TG-001 11","chat":{"id":7,"type":"private"},"from":{"id":8}}},
                {"update_id":5,"message":{"text":"/priority TG-001 12","chat":{"id":7,"type":"group"},"from":{"id":7}}},
                {"update_id":6,"message":{"text":"/priority TG-001 94","chat":{"id":7,"type":"private"},"from":{"id":7}}}
            ]}`
			_, _ = w.Write([]byte(fmtBody))
		case "/botfake/sendMessage":
			var reply struct {
				Text string `json:"text"`
			}
			_ = json.NewDecoder(r.Body).Decode(&reply)
			select {
			case replies <- reply.Text:
			default:
			}
			_, _ = w.Write([]byte(`{"ok":true,"result":{}}`))
			cancel()
		default:
			http.NotFound(w, r)
		}
	}))
	defer rpc.Close()
	hub := &Hub{}
	Bot{token: "fake", admin: 7, base: rpc.URL, client: rpc.Client(), hub: hub}.poll(ctx)
	if len(hub.pending) != 1 || hub.pending[0].Priority != 94 {
		t.Fatalf("unexpected Telegram dispatch: %+v", hub.pending)
	}
	select {
	case reply := <-replies:
		if !strings.HasPrefix(reply, "Queued") {
			t.Fatal(reply)
		}
	default:
		t.Fatal("no reply to authorised Telegram update")
	}
}
