package main

import (
	"encoding/json"
	"strings"
	"testing"
)

const samplePlan = `# План работ

Статус: видение зафиксировано; открыта волна 1.

## Волна 1 — Форк и фундамент

- [ ] **Видение продукта** — заполнить docs/product.md: проблема,
  пользователь, сценарии.
  Готово, когда: секции заполнены.
- [x] **git init** — свежий репозиторий. (9d5b88c)

## Волна 2 — IDE-каркас

- [ ] **Каркас лейаута** — activity bar + сайдбар-вью.

## Отложенные идеи

- Переименовать папку воркспейса — 23.11.26.
`

func TestParsePlan(t *testing.T) {
	st := AgentState{}
	parsePlan(samplePlan, &st)

	if st.PlanStatus != "видение зафиксировано; открыта волна 1." {
		t.Errorf("PlanStatus = %q", st.PlanStatus)
	}
	if len(st.Waves) != 2 {
		t.Fatalf("волн: %d, ожидается 2", len(st.Waves))
	}
	w1 := st.Waves[0]
	if w1.Title != "Волна 1 — Форк и фундамент" {
		t.Errorf("заголовок волны: %q", w1.Title)
	}
	if len(w1.Tasks) != 2 {
		t.Fatalf("задач в волне 1: %d, ожидается 2", len(w1.Tasks))
	}
	tk := w1.Tasks[0]
	if tk.Done || tk.Name != "Видение продукта" {
		t.Errorf("задача 1: %+v", tk)
	}
	if !strings.Contains(tk.Note, "пользователь, сценарии.") ||
		!strings.Contains(tk.Note, "Готово, когда: секции заполнены.") {
		t.Errorf("примечание не собрало строки-продолжения: %q", tk.Note)
	}
	if !w1.Tasks[1].Done || w1.Tasks[1].Name != "git init" {
		t.Errorf("задача 2: %+v", w1.Tasks[1])
	}
	if len(st.Waves[1].Tasks) != 1 || st.Waves[1].Tasks[0].Name != "Каркас лейаута" {
		t.Errorf("волна 2: %+v", st.Waves[1])
	}
	if len(st.Ideas) != 1 || !strings.Contains(st.Ideas[0], "Переименовать папку") {
		t.Errorf("отложенные идеи: %v", st.Ideas)
	}
}

const sampleSession = `# Session — где остановились

Агент читает в начале сессии и перезаписывает в конце.

## Состояние

- Проект инициализирован: создан скелет.
- Git пока не инициализирован.

## Что дальше

Взять задачу «Видение продукта» из волны 1.

## Открытые вопросы

- Что такое Contelor?
- Какой стек?
`

func TestParseSession(t *testing.T) {
	s := AgentSession{}
	parseSession(sampleSession, &s)
	if len(s.State) != 2 || len(s.Next) != 1 || len(s.Questions) != 2 {
		t.Fatalf("секции: state=%d next=%d q=%d", len(s.State), len(s.Next), len(s.Questions))
	}
	if s.Next[0] != "Взять задачу «Видение продукта» из волны 1." {
		t.Errorf("next: %q", s.Next[0])
	}
}

func TestAgentStateJSON(t *testing.T) {
	st := AgentState{HasAgent: true, PlanStatus: "тест"}
	parsePlan(samplePlan, &st)
	out, err := json.Marshal(st)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out), `"hasAgent":true`) {
		t.Errorf("нет hasAgent: %s", out)
	}
}
