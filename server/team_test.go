package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestTeamCanOnlyUpdateItsOwnTaskInOrder(t *testing.T) {
	key := strings.Repeat("x", 40)
	router := routes(&Hub{}, t.TempDir(), key, false)
	call := func(path, token, body string) (int, Work) {
		t.Helper()
		r := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		var item Work
		if w.Code == 200 {
			if err := json.Unmarshal(w.Body.Bytes(), &item); err != nil {
				t.Fatal(err)
			}
		}
		return w.Code, item
	}
	if c, _ := call("/api/team/dispatch", "bad", `{"kind":"Water","brief":"refill"}`); c != 401 {
		t.Fatal(c)
	}
	status, task := call("/api/team/dispatch", key, `{"kind":"Water","brief":"Refill","deadline":"14:00"}`)
	if status != 200 || len(task.ID) != 32 || task.State != "assigned" {
		t.Fatal(status, task)
	}
	if c, _ := call("/api/team/task", strings.Repeat("a", 32), `{}`); c != 404 {
		t.Fatal(c)
	}
	if c, _ := call("/api/team/task", task.ID, `{"state":"completed"}`); c != 409 {
		t.Fatal(c)
	}
	if c, _ := call("/api/team/task", task.ID, `{"state":"accepted"}`); c != 200 {
		t.Fatal(c)
	}
	if c, _ := call("/api/team/task", task.ID, `{"state":"completed","reply":"filled"}`); c != 200 {
		t.Fatal(c)
	}
	if c, v := call("/api/team/task", task.ID, `{}`); c != 200 || v.State != "completed" || v.Reply != "filled" {
		t.Fatal(c, v)
	}
}
