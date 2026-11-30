> Зачем: карта Go-бэкенда Contelor (форк ReaderMD v1.2). Валидна для main
> на момент волны 6 (режимы сайдбара); обновлять при структурных изменениях.

## Карта пакетов

Один пакет `main` в корне репозитория; фронтенд — `frontend/` (см. frontend.md).

- `main.go` — точка входа Wails: окно 1280×860 (тёмная тема), embed
  `frontend/dist`, SingleInstanceLock (UniqueId contelor-4f2a9c3e),
  DragAndDrop; `findStartupFile` — «открыть с помощью» .md из аргументов.
- `app.go` — структура App и её методы-привязки: диалоги, буфер, заголовок
  окна, StartWatch/StopWatch, TakeStartupFile, OpenExternal.
- `tree.go` — `LoadTree(root, optsJson)`: обход ФС, skipDirs (~28 служебных
  каталогов), фильтр dirs/include/exclude, опция `all` — все файлы проекта
  (режим «Проводник»; без неё — только md), сортировка; тесты в
  `tree_test.go`.
- `mask.go` — `matchGlob`: правило без «/» = имя на любой глубине, с «/» =
  путь от корня, `**` = любое число сегментов.
- `files.go` — ReadFile, ReadFileBase64 (картинки → data-URI, лимит 16 МБ).
- `edit.go` — WriteFile (tmp+rename, атомарно), CreateFile (любые
  расширения: md — с шаблоном-заголовком, остальные — пустые)/
  CreateFolder/RenameEntry/DeleteEntry.
- `search.go` — SearchAll (по содержимому), SearchFiles (по именам).
- `replace.go` — ReplaceInFiles (опция учёта регистра).
- `watch.go` — fsnotify → событие «fs:changed» во фронт.
- `settings.go` — `%APPDATA%\contelor\settings.json`, GetSettings/SaveSettings
  (сырой JSON, без Go-типов).
- `export.go` — ExportHTML (автономный файл, стили темы вшиты).
- `version.go` — AppVersion (0.1.0) + привязка Version().
- `agentstate.go` — Workspace(): парс `docs/backlog.md` (очередь, вопросы
  владельцу, отложенные) и `.agent/archive/*.md` (волны с `[x]`, файл на
  волну, склейка по порядку имён) → JSON; read-only, тесты в
  `agentstate_test.go` (ADR-6: plan/session парсеры удалены; ADR-7: новые
  дома файлов).
- `mask_test.go` — тесты glob-матчера; `tree_test.go` — тесты дерева
  (md-only и all).

## Рецепты типовых изменений

- Новый метод для фронта: метод на `*App` (app.go или рядом) → `wails build`
  перегенерирует `frontend/wailsjs` → добавить сигнатуру в `GoApp`
  (frontend/src/api.ts).
- Новая настройка: поле в `Settings` + `defaultSettings()` во
  frontend/src/types.ts; бэкенд хранит JSON «как есть», Go-типизация не нужна.
- Фильтрация дерева: tree.go (опции, skipDirs) + mask.go (сопоставление) +
  mask_test.go (тесты на правило).

## Готчи

- `//go:embed all:frontend/dist` — dist должен существовать к моменту
  `go build`; wails build собирает его сам, но чистый `go build` упадёт.
- WriteFile — только tmp+rename; не заменять прямой записью.
- Watcher видит и свои записи — от самозатирания правок защищает guard во
  фронте (main.ts refreshAfterChange: `editorActive()` → не перечитывать файл).
- Wails 2.17 dev-режим: `WAILS_DEV_ALLOWED_HOSTS` задаётся в dev.cmd.
