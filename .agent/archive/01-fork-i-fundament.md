## Волна 1 — Форк и фундамент

- [x] **Доки MVP** — заполнить product.md, architecture.md, AGENTS.md
  (проект, стек, проверки), ADR-1…4. (9d5b88c)
  Готово, когда: секции заполнены, ссылки резолвятся, плейсхолдеров нет.
- [x] **git init** — свежий репозиторий, `.gitignore` (node_modules/,
  build/, .agent/code/, .env). (9d5b88c)
  Готово, когда: git log содержит первый коммит с доками.
- [x] **Форк кодовой базы** — скопировать исходники ReaderMD (без `.git`,
  build/, node_modules/, .zcode/). (0f3ab40)
  Готово, когда: дерево исходников в воркспейсе, `go test ./...` зелёный.
- [x] **Ребрендинг contelor** — go.mod-модуль, wails.json, package.json,
  титул окна/About, `%APPDATA%\contelor`, версия 0.1.0, README. (0f3ab40)
  Готово, когда: `wails build` собирает contelor.exe, настройки пишутся в
  %APPDATA%\contelor.
- [x] **Код-карты** — `.agent/code/backend.md` + frontend.md по
  унаследованной кодовой базе. (238b4bb)
  Готово, когда: карты описывают пакеты/модули и рецепты, без номеров строк.
