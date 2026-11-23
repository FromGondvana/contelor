package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
)

// Снимок рабочей памяти .agent/ для панели «Состояние» (read-only).
type AgentState struct {
	HasAgent   bool         `json:"hasAgent"`
	PlanStatus string       `json:"planStatus"`
	Waves      []AgentWave  `json:"waves"`
	Ideas      []string     `json:"ideas"`
	Session    AgentSession `json:"session"`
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

type AgentSession struct {
	State     []string `json:"state"`
	Next      []string `json:"next"`
	Questions []string `json:"questions"`
}

// AgentState парсит .agent/plan.md и .agent/session.md проекта и
// возвращает JSON для фронтенда. Панель только читает — правки файлов
// остаются за агентом/владельцем.
func (a *App) AgentState(root string) (string, error) {
	st := AgentState{}
	if data, err := os.ReadFile(filepath.Join(root, ".agent", "plan.md")); err == nil {
		st.HasAgent = true
		parsePlan(string(data), &st)
	}
	if data, err := os.ReadFile(filepath.Join(root, ".agent", "session.md")); err == nil {
		st.HasAgent = true
		parseSession(string(data), &st.Session)
	}
	out, err := json.Marshal(st)
	if err != nil {
		return "", err
	}
	return string(out), nil
}

/* ================= парсер plan.md ================= */

func parsePlan(text string, st *AgentState) {
	section := "" // "wave" | "ideas" | ""
	var wave *AgentWave

	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimRight(raw, " \t\r")
		trimmed := strings.TrimSpace(line)

		if strings.HasPrefix(line, "Статус:") {
			st.PlanStatus = strings.TrimSpace(strings.TrimPrefix(line, "Статус:"))
			continue
		}
		if strings.HasPrefix(trimmed, "## ") {
			title := strings.TrimSpace(strings.TrimPrefix(trimmed, "## "))
			wave = nil
			switch {
			case strings.HasPrefix(title, "Волна"):
				section = "wave"
				st.Waves = append(st.Waves, AgentWave{Title: title})
				wave = &st.Waves[len(st.Waves)-1]
			case strings.HasPrefix(title, "Отложенные"):
				section = "ideas"
			default:
				section = ""
			}
			continue
		}
		if trimmed == "" || strings.HasPrefix(trimmed, "<!--") || strings.HasPrefix(trimmed, "-->") ||
			strings.HasPrefix(trimmed, "# ") {
			continue
		}

		// продолжение описания задачи (строки с отступом)
		if section == "wave" && wave != nil && len(wave.Tasks) > 0 && isIndented(line) {
			t := &wave.Tasks[len(wave.Tasks)-1]
			t.Note = joinNote(t.Note, trimmed)
			continue
		}

		switch {
		case strings.HasPrefix(trimmed, "- [ ] "):
			addPlanTask(wave, false, strings.TrimPrefix(trimmed, "- [ ] "))
		case strings.HasPrefix(trimmed, "- [x] "), strings.HasPrefix(trimmed, "- [X] "):
			addPlanTask(wave, true, strings.TrimPrefix(strings.TrimPrefix(trimmed, "- [x] "), "- [X] "))
		case section == "ideas" && strings.HasPrefix(trimmed, "- "):
			st.Ideas = append(st.Ideas, strings.TrimPrefix(trimmed, "- "))
		}
	}
}

func addPlanTask(wave *AgentWave, done bool, rest string) {
	if wave == nil {
		return
	}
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

/* ================= парсер session.md ================= */

func parseSession(text string, s *AgentSession) {
	section := ""
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimRight(raw, " \t\r")
		trimmed := strings.TrimSpace(line)

		if strings.HasPrefix(trimmed, "## ") {
			title := strings.TrimPrefix(trimmed, "## ")
			switch {
			case strings.HasPrefix(title, "Состояние"):
				section = "state"
			case strings.HasPrefix(title, "Что дальше"):
				section = "next"
			case strings.HasPrefix(title, "Открытые вопросы"):
				section = "questions"
			default:
				section = ""
			}
			continue
		}
		if trimmed == "" || strings.HasPrefix(trimmed, "<!--") || strings.HasPrefix(trimmed, "-->") ||
			strings.HasPrefix(trimmed, "# ") {
			continue
		}
		item := strings.TrimPrefix(trimmed, "- ")
		switch section {
		case "state":
			s.State = append(s.State, item)
		case "next":
			s.Next = append(s.Next, item)
		case "questions":
			s.Questions = append(s.Questions, item)
		}
	}
}
