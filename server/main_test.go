package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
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
