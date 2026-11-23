package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

// writeFile кладёт файл по пути rel (слэши) во временный проект.
func writeFile(t *testing.T, root, rel, content string) {
	t.Helper()
	p := filepath.Join(root, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

const testBacklog = `# Backlog — очередь работ

## Очередь

- **Режимы сайдбара** — три режима левой панели.
  Критерий: режимы переключаются в activity bar.
  Примечание: расходится со сценарием «Фокус».
- **«Избранные» → «Доска»** — избранное переделать в закрепления.

## Вопросы владельцу

- Заводить git-remote и push?
- Настройки: переносить старый settings.json при
  первом запуске или начать с нуля?

## Отложенные идеи

- Outline (TOC) в сайдбаре.

## Формат записи

- **Название** — что сделать и зачем.
  Критерий: наблюдаемый результат.
`

const testArchiveW1 = `# Архив — выполненные задачи

## Волна 1 — Форк и фундамент

- [x] **Доки MVP** — заполнить доки. (9d5b88c)
  Готово, когда: плейсхолдеров нет.
- [x] **git init** — свежий репозиторий. (9d5b88c)
`

const testArchiveW2 = `## Выполненные

- [x] **Протокол** — упрощение рабочей памяти. (2026-11-23)
`

func TestWorkspaceParsesBacklogAndArchive(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "docs/backlog.md", testBacklog)
	writeFile(t, root, ".agent/archive/w1.md", testArchiveW1)
	writeFile(t, root, ".agent/archive/w2.md", testArchiveW2)

	var app App
	out, err := app.Workspace(root)
	if err != nil {
		t.Fatal(err)
	}
	var ws Workspace
	if err := json.Unmarshal([]byte(out), &ws); err != nil {
		t.Fatal(err)
	}

	if !ws.HasAgent {
		t.Fatal("hasAgent = false, хочу true")
	}

	if len(ws.Queue) != 2 {
		t.Fatalf("записей в очереди %d, хочу 2", len(ws.Queue))
	}
	if ws.Queue[0].Name != "Режимы сайдбара" {
		t.Errorf("имя 1-й записи: %q", ws.Queue[0].Name)
	}
	want := "три режима левой панели. Критерий: режимы переключаются в activity bar. Примечание: расходится со сценарием «Фокус»."
	if ws.Queue[0].Note != want {
		t.Errorf("примечание 1-й записи:\n %q\nхочу:\n %q", ws.Queue[0].Note, want)
	}
	if ws.Queue[1].Name != "«Избранные» → «Доска»" || ws.Queue[1].Done {
		t.Errorf("2-я запись: %+v", ws.Queue[1])
	}

	if len(ws.Questions) != 2 {
		t.Fatalf("вопросов %d, хочу 2", len(ws.Questions))
	}
	wantQ := "Настройки: переносить старый settings.json при первом запуске или начать с нуля?"
	if ws.Questions[1] != wantQ {
		t.Errorf("2-й вопрос:\n %q\nхочу:\n %q", ws.Questions[1], wantQ)
	}

	if len(ws.Deferred) != 1 || ws.Deferred[0] != "Outline (TOC) в сайдбаре." {
		t.Errorf("отложенные идеи: %+v", ws.Deferred)
	}

	// волны из двух файлов склеиваются по порядку имён
	if len(ws.Archive) != 2 {
		t.Fatalf("групп архива %d, хочу 2", len(ws.Archive))
	}
	if ws.Archive[0].Title != "Волна 1 — Форк и фундамент" {
		t.Errorf("заголовок группы: %q", ws.Archive[0].Title)
	}
	if len(ws.Archive[0].Tasks) != 2 {
		t.Fatalf("задач в волне 1: %d, хочу 2", len(ws.Archive[0].Tasks))
	}
	task := ws.Archive[0].Tasks[0]
	if !task.Done || task.Name != "Доки MVP" {
		t.Errorf("1-я задача архива: %+v", task)
	}
	wantNote := "заполнить доки. (9d5b88c) Готово, когда: плейсхолдеров нет."
	if task.Note != wantNote {
		t.Errorf("примечание задачи:\n %q\nхочу:\n %q", task.Note, wantNote)
	}
	if ws.Archive[0].File != ".agent/archive/w1.md" {
		t.Errorf("файл волны 1: %q", ws.Archive[0].File)
	}
	if ws.Archive[1].Title != "Выполненные" || ws.Archive[1].File != ".agent/archive/w2.md" {
		t.Errorf("волна 2: %+v", ws.Archive[1])
	}
}

func TestWorkspaceArchiveOnly(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, ".agent/archive/w1.md", testArchiveW1)

	var app App
	out, err := app.Workspace(root)
	if err != nil {
		t.Fatal(err)
	}
	var ws Workspace
	if err := json.Unmarshal([]byte(out), &ws); err != nil {
		t.Fatal(err)
	}
	if !ws.HasAgent {
		t.Error("hasAgent = false при наличии .agent/archive/, хочу true")
	}
	if len(ws.Queue) != 0 || len(ws.Questions) != 0 || len(ws.Deferred) != 0 {
		t.Errorf("очередь должна быть пуста: %+v", ws)
	}
	if len(ws.Archive) != 1 || ws.Archive[0].Title != "Волна 1 — Форк и фундамент" {
		t.Errorf("архив: %+v", ws.Archive)
	}
}

func TestWorkspaceWithoutAgentDir(t *testing.T) {
	var app App
	out, err := app.Workspace(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	var ws Workspace
	if err := json.Unmarshal([]byte(out), &ws); err != nil {
		t.Fatal(err)
	}
	if ws.HasAgent {
		t.Error("hasAgent = true без рабочей памяти, хочу false")
	}
	if ws.Queue == nil || ws.Questions == nil || ws.Deferred == nil || ws.Archive == nil {
		t.Error("пустые поля должны сериализоваться в [], не null")
	}
}

func TestArchiveIgnoresTextBeforeFirstGroup(t *testing.T) {
	text := "Забытый текст без заголовка\n- [x] **Сирота** — не должна попасть в группы.\n\n## Группа\n\n- [x] **Задача** — суть.\n"
	var waves []AgentWave
	parseArchive(text, &waves)
	if len(waves) != 1 || len(waves[0].Tasks) != 1 {
		t.Fatalf("хочу 1 группу с 1 задачей, получено: %+v", waves)
	}
}
