package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
)

// Снимок рабочей памяти .agent/ для панели «Рабочее пространство»
// (read-only).
type Workspace struct {
	HasAgent  bool        `json:"hasAgent"`
	Queue     []AgentTask `json:"queue"`
	Questions []string    `json:"questions"`
	Deferred  []string    `json:"deferred"`
	Archive   []AgentWave `json:"archive"`
}

type AgentWave struct {
	Title string      `json:"title"`
	Tasks []AgentTask `json:"tasks"`
}

type AgentTask struct {
	Done bool   `json:"done"`
	Name string `json:"name"`
	Note string `json:"note"`
}

// Workspace парсит .agent/backlog.md (очередь, вопросы владельцу,
// отложенные идеи) и .agent/archive.md (выполненные) и возвращает JSON
// для фронтенда. Панель только читает — правки файлов остаются за
// агентом/владельцем.
func (a *App) Workspace(root string) (string, error) {
	ws := Workspace{
		Queue:     []AgentTask{},
		Questions: []string{},
		Deferred:  []string{},
		Archive:   []AgentWave{},
	}
	if data, err := os.ReadFile(filepath.Join(root, ".agent", "backlog.md")); err == nil {
		ws.HasAgent = true
		parseBacklog(string(data), &ws)
	}
	if data, err := os.ReadFile(filepath.Join(root, ".agent", "archive.md")); err == nil {
		ws.HasAgent = true
		parseArchive(string(data), &ws.Archive)
	}
	out, err := json.Marshal(ws)
	if err != nil {
		return "", err
	}
	return string(out), nil
}

/* ================= парсер backlog.md ================= */

func parseBacklog(text string, ws *Workspace) {
	section := ""
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimRight(raw, " \t\r")
		trimmed := strings.TrimSpace(line)

		if strings.HasPrefix(trimmed, "## ") {
			title := strings.TrimPrefix(trimmed, "## ")
			switch {
			case strings.HasPrefix(title, "Очередь"):
				section = "queue"
			case strings.HasPrefix(title, "Вопросы"):
				section = "questions"
			case strings.HasPrefix(title, "Отложенные"):
				section = "deferred"
			default:
				section = ""
			}
			continue
		}
		if trimmed == "" || strings.HasPrefix(trimmed, "<!--") || strings.HasPrefix(trimmed, "-->") ||
			strings.HasPrefix(trimmed, "# ") {
			continue
		}

		switch section {
		case "queue":
			// продолжение записи (строки с отступом)
			if len(ws.Queue) > 0 && isIndented(line) {
				t := &ws.Queue[len(ws.Queue)-1]
				t.Note = joinNote(t.Note, trimmed)
				continue
			}
			if strings.HasPrefix(trimmed, "- ") {
				name, note := splitTask(strings.TrimPrefix(trimmed, "- "))
				ws.Queue = append(ws.Queue, AgentTask{Name: name, Note: note})
			}
		case "questions":
			ws.Questions = joinListItem(ws.Questions, line, trimmed)
		case "deferred":
			ws.Deferred = joinListItem(ws.Deferred, line, trimmed)
		}
	}
}

// joinListItem дописывает элемент списка, склеивая строки-продолжения
// с отступом в предыдущий элемент.
func joinListItem(items []string, line, trimmed string) []string {
	if len(items) > 0 && isIndented(line) {
		items[len(items)-1] = joinNote(items[len(items)-1], trimmed)
		return items
	}
	if strings.HasPrefix(trimmed, "- ") {
		return append(items, strings.TrimPrefix(trimmed, "- "))
	}
	return items
}

/* ================= парсер archive.md ================= */

func parseArchive(text string, waves *[]AgentWave) {
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimRight(raw, " \t\r")
		trimmed := strings.TrimSpace(line)

		if strings.HasPrefix(trimmed, "## ") {
			*waves = append(*waves, AgentWave{
				Title: strings.TrimSpace(strings.TrimPrefix(trimmed, "## ")),
			})
			continue
		}
		if trimmed == "" || strings.HasPrefix(trimmed, "<!--") || strings.HasPrefix(trimmed, "-->") ||
			strings.HasPrefix(trimmed, "# ") {
			continue
		}
		if len(*waves) == 0 {
			continue
		}
		w := &(*waves)[len(*waves)-1]
		// продолжение описания задачи (строки с отступом)
		if len(w.Tasks) > 0 && isIndented(line) {
			t := &w.Tasks[len(w.Tasks)-1]
			t.Note = joinNote(t.Note, trimmed)
			continue
		}
		switch {
		case strings.HasPrefix(trimmed, "- [ ] "):
			addArchiveTask(w, false, strings.TrimPrefix(trimmed, "- [ ] "))
		case strings.HasPrefix(trimmed, "- [x] "), strings.HasPrefix(trimmed, "- [X] "):
			rest := strings.TrimPrefix(strings.TrimPrefix(trimmed, "- [x] "), "- [X] ")
			addArchiveTask(w, true, rest)
		}
	}
}

func addArchiveTask(wave *AgentWave, done bool, rest string) {
	name, note := splitTask(rest)
	wave.Tasks = append(wave.Tasks, AgentTask{Done: done, Name: name, Note: note})
}

// splitTask выделяет «**Имя**» и остаток строки (суть/критерий).
func splitTask(rest string) (string, string) {
	name := strings.TrimSpace(rest)
	note := ""
	if strings.HasPrefix(rest, "**") {
		if end := strings.Index(rest[2:], "**"); end >= 0 {
			name = strings.TrimSpace(rest[2 : 2+end])
			note = strings.TrimSpace(rest[2+end+2:])
			note = strings.TrimLeft(note, "—–-:")
			note = strings.TrimSpace(note)
		}
	}
	return name, note
}

func joinNote(note, add string) string {
	if note == "" {
		return add
	}
	return note + " " + add
}

func isIndented(line string) bool {
	return strings.HasPrefix(line, " ") || strings.HasPrefix(line, "\t")
}
