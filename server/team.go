package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

type Work struct {
	ID       string    `json:"id"`
	Kind     string    `json:"kind"`
	Brief    string    `json:"brief"`
	Deadline string    `json:"deadline"`
	State    string    `json:"state"`
	Reply    string    `json:"reply"`
	Updated  time.Time `json:"updated"`
}
type teamDesk struct {
	mu    sync.Mutex
	tasks map[string]*Work
}

func (d *teamDesk) routes(mux *http.ServeMux, key string) {
	mux.HandleFunc("POST /api/team/dispatch", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if !auth(r.Header.Get("Authorization"), key) {
			http.Error(w, "unauthorised", 401)
			return
		}
		var input Work
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&input) != nil {
			http.Error(w, "invalid task", 400)
			return
		}
		kind := input.Kind == "Water" || input.Kind == "Crane" || input.Kind == "Gate" || input.Kind == "Transport"
		input.Brief = strings.TrimSpace(input.Brief)
		if !kind || input.Brief == "" || len([]rune(input.Brief)) > 240 || len([]rune(input.Deadline)) > 60 {
			http.Error(w, "invalid task", 400)
			return
		}
		var token [16]byte
		if _, err := rand.Read(token[:]); err != nil {
			http.Error(w, "cannot create task", 503)
			return
		}
		input.ID = hex.EncodeToString(token[:])
		input.State = "assigned"
		input.Reply = ""
		input.Updated = time.Now().UTC()
		d.mu.Lock()
		for id, task := range d.tasks {
			if time.Since(task.Updated) > 12*time.Hour {
				delete(d.tasks, id)
			}
		}
		if len(d.tasks) >= 128 {
			d.mu.Unlock()
			http.Error(w, "task limit reached", 429)
			return
		}
		d.tasks[input.ID] = &input
		result := input
		d.mu.Unlock()
		jsonWork(w, result)
	})
	mux.HandleFunc("POST /api/team/task", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || len(token) != 32 {
			http.Error(w, "unauthorised", 401)
			return
		}
		var input struct {
			State string `json:"state"`
			Reply string `json:"reply"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&input) != nil || len([]rune(input.Reply)) > 240 {
			http.Error(w, "invalid update", 400)
			return
		}
		d.mu.Lock()
		defer d.mu.Unlock()
		task := d.tasks[token]
		if task == nil || time.Since(task.Updated) > 12*time.Hour {
			http.Error(w, "task unavailable", 404)
			return
		}
		if input.State != "" {
			if (task.State == "assigned" && input.State == "accepted") ||
				(task.State == "accepted" && input.State == "completed") {
				task.State = input.State
				task.Reply = strings.TrimSpace(input.Reply)
				task.Updated = time.Now().UTC()
			} else if input.State != task.State {
				http.Error(w, "invalid transition", 409)
				return
			}
		}
		jsonWork(w, *task)
	})
}
func jsonWork(w http.ResponseWriter, work Work) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(work)
}
