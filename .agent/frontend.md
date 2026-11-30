> Зачем: карта фронтенда Contelor (vanilla TS без фреймворка, Vite).
> Валидна для main на момент волны 7 (подсветка); обновлять при
> структурных изменениях.

## Карта модулей

- `main.ts` — boot(): настройки, тема, zoom, wiring кнопок/клавиатуры/
  watch/drop, стартовый файл, открытие проекта; applyTheme, toggleSidebar;
  refreshAfterChange — reloadTrees + перерисовка доски/open-вью.
- `state.ts` — глобальный state (root, tree + treeAll, files + filesAll,
  fileSet + fileSetAll, current, история файлов и проектов); activeMask/activeTemplate/
  currentSort + treeOptsJson (md-режим) и explorerOptsJson (`{"all":true}`);
  board вместо favorites (boardFiles/isBoardPinned/toggleBoardPin);
  saveSettings с дебаунсом 400 мс; onTreeRender listeners; projectLists
  (частые/недавние корни — openview, projmenu); миграции
  настроек (sidebarTab files→md, projects→open; favorites→board;
  досев новых пресетов; legacy-дефолтные маркеры → методологические).
- `project.ts` — openProject (exitEditor перед сменой проекта, оба дерева
  Promise.all + восстановление + StartWatch + инкремент projectOpens;
  opts.navigate — переход по истории без записи в неё), projectBack/
  Forward — назад/вперёд по истории проектов (Ctrl+Alt+←/→; без истории
  в сессии «назад» берёт прошлый проект из недавних), firstFile,
  flattenFiles/flattenAll, reloadTrees, refreshAll.
- `api.ts` — типизированный GoApp (window.go.main.App), rt() (рантайм),
  copyText, errMsg.
- `types.ts` — Settings (board, projectOpens, sidebarTab:
  explorer|md|board|open|workspace), FileNode, Mask, FilterTemplate,
  HIGHLIGHT_PRESETS + DEFAULT_MARKERS (имена методологии md-слоя) и
  LEGACY_DEFAULT_MARKERS (для миграции настроек).
- `version.ts` — заголовок окна: baseTitle/fileTitle.
- `editor/editor.ts` — CodeMirror 6: enter/exitEditor (с confirmUnsaved,
  guard: редактируются только md), saveEditor, dirty, тулбар TOOLBAR,
  синхронизация строк ридер↔редактор.
- `markdown/render.ts` — renderMarkdown (markdown-it + DOMPurify +
  task-lists + hljs, data-line у блоков); slug.ts — кириллические якоря;
  links.ts — resolveRel, isMarkdownPath; codeview.ts — просмотр не-md
  файлов: fileLang (карта расширение/имя → язык hljs + фолбэк по
  getLanguage) и renderCodeFile (подсветка ≤ 512 КБ, дальше plain).
- `ui/viewer.ts` — openFile (md → рендер/toc; картинки → превью через
  ReadFileBase64; svg → готовый вид + переключение на исходник,
  renderSvgView/toggleSvgSource — исходник лениво; не-md →
  renderCodeFile + decorate → .code-block с подписью языка и
  копированием; бинарные — заглушка; дерево → крошки → история),
  decorate (copy-кнопки, картинки), переходы по ссылкам, highlightQuery,
  jumpToLine.
- `ui/tree.ts` — renderTree по режиму (currentTree: treeAll в «Проводнике»,
  tree в MD), контекстное меню (через ui/ctxmenu.ts), pin-индикатор,
  newFileAtRoot; newEntry — создание файлов любых типов и папок.
- `ui/sidebar.ts` — switchSidebarTab: вкладки explorer|md (общий контейнер
  view-files), board, open, workspace; рендер вью при переключении; в
  activity bar MD-проводник — первый вид (перед explorer).
- `ui/board.ts` — вью «Доска»: board[state.root], клик открывает, unpin,
  отсутствующие файлы — приглушённо.
- `ui/openview.ts` — вью «Открыть проект»: «Открыть папку…», «Частые»,
  «Недавние» (данные из projectLists в state.ts).
- `ui/projmenu.ts` — меню быстрого переключения проектов: клик по кнопке
  проекта в статусбаре → showCtxMenu (частые/недавние без текущего +
  «Открыть папку…»).
- `ui/tabs.ts` — файловые вкладки: renderTabs, cycleTab, закрытие
  крестиком/средним кликом; setTabOpener/setTabsEmptied для wiring;
  контекстное меню — «Закрыть все», «Закрыть все кроме этой»
  (closeAllTabs/closeOtherTabs).
- `ui/ctxmenu.ts` — общее контекстное меню: showCtxMenu (список CtxItem →
  #overlay-root), закрытие кликом мимо/Escape; используется деревом и
  вкладками.
- `ui/workspace.ts` — панель «Рабочее пространство»: очередь/вопросы/идеи
  из docs/backlog.md + архив из .agent/archive/ (read-only); клик
  открывает файл волны.
- `ui/highlight.ts` — подсветка строк дерева/доски: rowHighlight → класс
  std-hl/mark-hl + inline --hl-color (пресеты точных имён + маркеры-подстроки);
  правило окраски — в styles/tree.css (дерево + доска).
- `ui/masks.ts` — меню фильтров, cycleSort (в «Проводнике» — sorts
  проекта), updateTreeHeader (воронка скрыта в «Проводнике»).
- `ui/overlays.ts` — палитра Ctrl+P (доска вместо избранного); поиск
  Ctrl+Shift+F с заменой.
- `ui/settings.ts`, `ui/ask.ts`, `ui/toast.ts`, `ui/export.ts` — диалоги,
  подтверждения, тосты, экспорт.
- `ui/toc.ts` — оглавление справа + scroll-spy.
- `ui/layout.ts` — хлебные крошки, назад/вперёд, resizer сайдбара.
- `ui/icons.ts` — inline SVG-иконки; logoSvg для приветствия.
- `dev/mock.ts` — `?mock`: фейковый Wails-рантайм для браузера (LoadTree
  понимает `all`).
- `styles/` — vars (тёмная/светлая темы), layout, ide, tree, sidebar
  (доска + open-вью), viewer, editor, overlays, toc, toast.

## Рецепты типовых изменений

- Новая кнопка: элемент в frontend/index.html → wiring в main.ts
  wireTopbar() → иконка из ui/icons.ts.
- Новый сайдбар-вью: кнопка в activity bar + запись в VIEWS (ui/sidebar.ts)
  + вью-контейнер в index.html + рендер при переключении.
- Новая горячая клавиша: wireKeyboard() в main.ts; учесть editorActive()
  (Ctrl+B в редакторе — полужирный, вне — сайдбар).
- Изменение рендера: markdown/render.ts; постобработка — decorate() в
  viewer.ts; подсветка не-md файлов — карта расширений в
  markdown/codeview.ts.

## Готчи

- Циклические импорты (toc.ts ↔ viewer.ts, tree.ts ↔ viewer.ts):
  элементы DOM брать напрямую getElementById на верхнем уровне, не через
  импорт соседнего модуля.
- explorer и md делят контейнер #view-files — переключение видимости
  keyed от showTree, не от совпадения таба (иначе контейнер прячется
  сам на себе).
- Маски/шаблоны/дефолтный фильтр действуют только в MD-проводнике;
  state.files — md с маской, state.filesAll — все файлы.
- `#content` — контейнер прокрутки ридера; `.editing` меняет раскладку
  (reader прячется, editor-root занимает всё).
- body.style.zoom — глобальный зум; влияет на все размеры.
- Сохранение настроек дебаунсится (400 мс) — тесты изменений настроек
  требуют паузы.
- Весь пользовательский md проходит DOMPurify — новые теги рендера
  согласовать с санитизацией.
