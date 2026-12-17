package main

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestCommentsTeamCodeStateAndPersistence(t *testing.T) {
	path := filepath.Join(t.TempDir(), "comments.json")
	key := strings.Repeat("k", 40)
	mux := http.NewServeMux()
	newCommentBoard(path, "team-code-123", key, "https://ivangrigin.github.io").routes(mux)
	do := func(method, url, body string, headers map[string]string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, url, strings.NewReader(body))
		req.RemoteAddr = "10.0.0.1:5000"
		for k, v := range headers {
			req.Header.Set(k, v)
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		return rec
	}
	team := map[string]string{"X-Team-Code": "team-code-123", "Origin": "https://ivangrigin.github.io"}
	if r := do("POST", "/api/comments", `{"name":"Anna","page":"/sea.html","text":"Button hidden"}`, nil); r.Code != 401 {
		t.Fatalf("no code: %d", r.Code)
	}
	r := do("POST", "/api/comments", `{"name":"Anna","page":"/sea.html","text":"Button hidden"}`, team)
	if r.Code != 201 || r.Header().Get("Access-Control-Allow-Origin") != "https://ivangrigin.github.io" {
		t.Fatalf("post: %d %q", r.Code, r.Header().Get("Access-Control-Allow-Origin"))
	}
	if r := do("POST", "/api/comments", `{"name":"","page":"/","text":"x"}`, team); r.Code != 400 {
		t.Fatalf("empty name: %d", r.Code)
	}
	if r := do("POST", "/api/comments/1", `{"state":"done","reply":"fixed"}`, team); r.Code != 401 {
		t.Fatalf("team code must not resolve: %d", r.Code)
	}
	if r := do("POST", "/api/comments/1", `{"state":"done","reply":"fixed"}`, map[string]string{"Authorization": "Bearer " + key}); r.Code != 200 {
		t.Fatalf("resolve: %d", r.Code)
	}
	if r := do("OPTIONS", "/api/comments", "", map[string]string{"Origin": "https://evil.example"}); r.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("foreign origin allowed")
	}
	reloaded := http.NewServeMux()
	newCommentBoard(path, "team-code-123", key, "").routes(reloaded)
	req := httptest.NewRequest("GET", "/api/comments?since=0", nil)
	req.Header.Set("X-Team-Code", "team-code-123")
	rec := httptest.NewRecorder()
	reloaded.ServeHTTP(rec, req)
	if !strings.Contains(rec.Body.String(), `"state":"done"`) || !strings.Contains(rec.Body.String(), `"reply":"fixed"`) {
		t.Fatalf("not persisted: %s", rec.Body.String())
	}
	for i := 0; i < 12; i++ {
		do("POST", "/api/comments", `{"name":"B","page":"/","text":"spam"}`, team)
	}
	if r := do("POST", "/api/comments", `{"name":"B","page":"/","text":"spam"}`, team); r.Code != 429 {
		t.Fatalf("rate limit: %d", r.Code)
	}
}
