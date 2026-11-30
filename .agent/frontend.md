> Зачем: карта фронтенда Contelor (vanilla TS без фреймворка, Vite).
> Валидна для main на момент волны 12 (верхняя полоса, режимы с Game DB);
> обновлять при структурных изменениях.

## Карта модулей

- `main.ts` — boot(): настройки, тема, zoom, wiring кнопок/клавиатуры/
  watch/drop, стартовый файл, открытие проекта; applyTheme, toggleSidebar;
  refreshAfterChange — reloadTrees + перерисовка доски/open-вью;
  wireTreeToolbar (только тулбар дерева) / wireTopbar (верхняя полоса:
  навигация, поиск, правка/сохранение/экспорт, режимы) / wireTabbar
  (сплит, оглавление, кнопка проекта в статусбаре).
- `state.ts` — глобальный state (root, tree + treeAll, files + filesAll,
  fileSet + fileSetAll, current, история файлов и проектов); focusDir
  (папка в фокусе вида «папки»); explorerMode()/treeView() — режим
  проводника и вариант отображения по проекту; activeMask/activeTemplate/
  currentSort + treeOptsJson (md-режим) и explorerOptsJson (`{"all":true}`);
  board вместо favorites (boardFiles/isBoardPinned/toggleBoardPin);
  saveSettings с дебаунсом 400 мс; onTreeRender listeners; projectLists
  (частые/недавние корни — openview, projmenu); миграции
  настроек (вкладки files/md → explorer, projects → open; favorites→board;
  досев новых пресетов; legacy-дефолтные маркеры → методологические).
- `filekind.ts` — класс файла (md/код/ассет/прочее) по расширению/имени;
  filterTreeByMode — клиентский фильтр дерева всех файлов для режимов
  «Game DB», «Код» и «Ассеты» (пустые папки отсекаются, узлы не
  мутируются); gamedb — GAME_DB_DIRS (database/databases/db/data/
  gamedata, любая глубина, папка БД показывается целиком) + hasDbDirs.
- `project.ts` — openProject (exitEditor перед сменой проекта, оба дерева
  Promise.all + восстановление (включая focusDir) + StartWatch + инкремент
  projectOpens; syncTreeModes/syncViewModeButton для тулбара), projectBack/
  Forward — назад/вперёд по истории проектов (Ctrl+Alt+←/→; без истории
  в сессии «назад» берёт прошлый проект из недавних), firstFile,
  flatten (экспортируется)/flattenFiles/flattenAll, reloadTrees, refreshAll.
- `api.ts` — типизированный GoApp (window.go.main.App), rt() (рантайм),
  copyText, errMsg.
- `types.ts` — Settings (board, projectOpens, sidebarTab:
  explorer|board|open|workspace, explorerMode/treeView/focusDir по
  проекту), ExplorerMode (full|md|code|assets), TreeView (tree|focus),
  FileNode, Mask, FilterTemplate,
  HIGHLIGHT_PRESETS + DEFAULT_MARKERS (имена методологии md-слоя) и
  LEGACY_DEFAULT_MARKERS (для миграции настроек).
- `version.ts` — заголовок окна: baseTitle/fileTitle.
- `editor/editor.ts` — CodeMirror 6: enter/exitEditor (с confirmUnsaved,
  guard: редактируются только md), saveEditor, dirty, тулбар TOOLBAR,
  синхронизация строк ридер↔редактор; syncEditButton — кнопки
  «Редактировать» и «Сохранить» верхней полосы.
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
- `ui/tree.ts` — renderTree по варианту отображения: классическое дерево
  или вид «папки» (фокус: шапка с именем папки — клик вверх, содержимое,
  папки-соседи полупрозрачным .dim, фокус валидируется по treeAll);
  currentTree по режиму проводника (md — tree с масками, full — treeAll,
  code/assets — filterTreeByMode), currentModeFiles (палитра/проверки),
  контекстное меню (через ui/ctxmenu.ts), pin-индикатор, newFileAtRoot;
  newEntry — создание файлов любых типов и папок.
- `ui/explorer.ts` — смена режима проводника (setExplorerMode), переключение
  варианта отображения (toggleTreeView), синхронизация полосы режимов
  (syncTreeModes: селектор `#mode-switch`, кнопка Game DB скрыта, если в
  дереве всех файлов нет папок БД) и кнопки вида (syncViewModeButton);
  смена не перечитывает деревья — фильтрация клиентская.
- `ui/sidebar.ts` — switchSidebarTab: вкладки explorer (единственный вид
  дерева; режимы — внутри) | board | open | workspace; рендер вью при
  переключении.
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
- `ui/masks.ts` — меню фильтров, cycleSort (в md-режиме с маской — sort
  маски, иначе sorts проекта), updateTreeHeader (воронка видна только
  в md-режиме проводника).
- `ui/overlays.ts` — палитра Ctrl+P (файлы активного режима проводника;
  доска вместо избранного); поиск
  Ctrl+Shift+F с заменой.
- `ui/settings.ts`, `ui/ask.ts`, `ui/toast.ts`, `ui/export.ts` — диалоги,
  подтверждения, тосты, экспорт.
- `ui/toc.ts` — оглавление справа + scroll-spy.
- `ui/layout.ts` — хлебные крошки, назад/вперёд, resizer сайдбара.
- `ui/icons.ts` — inline SVG-иконки; logoSvg для приветствия.
- `dev/mock.ts` — `?mock`: фейковый Wails-рантайм для браузера (LoadTree
  понимает `all`).
- `styles/` — vars (тёмная/светлая темы; --topbar-h), layout, ide
  (topbar + mode-switch), tree, sidebar (доска + open-вью), viewer,
  editor, overlays, toc, toast.

## Рецепты типовых изменений

- Новая кнопка: элемент в frontend/index.html → wiring в main.ts по
  месту (wireTopbar — верхняя полоса, wireTreeToolbar — тулбар дерева,
  wireTabbar — таббар/статусбар) → иконка из ui/icons.ts.
- Новый сайдбар-вью: кнопка в activity bar + запись в VIEWS (ui/sidebar.ts)
  + вью-контейнер в index.html + рендер при переключении.
- Новая горячая клавиша: wireKeyboard() в main.ts; учесть editorActive()
  (Ctrl+B в редакторе — полужирный, вне — сайдбар).
- Изменение рендера: markdown/render.ts; постобработка — decorate() в
  viewer.ts; подсветка не-md файлов — карта расширений в
  markdown/codeview.ts.

## Готчи

- Циклические импорты (toc.ts ↔ viewer.ts, tree.ts ↔ viewer.ts,
  project.ts ↔ ui/explorer.ts ↔ tree.ts):
  элементы DOM брать напрямую getElementById на верхнем уровне, не через
  импорт соседнего модуля.
- В activity bar один вид дерева — «Проводник» (explorer); режимы
  полный/md/gamedb/код/ассеты — переключателем в верхней полосе
  (#mode-switch), вариант отображения — в тулбаре дерева; всё по проекту.
- Маски/шаблоны/дефолтный фильтр действуют только в md-режиме проводника
  (воронка скрыта в остальных); state.tree — md с маской, state.treeAll —
  все файлы (источник клиентских фильтров «Game DB»/«Код»/«Ассеты» из
  filekind.ts).
- `#content` — контейнер прокрутки ридера; `.editing` меняет раскладку
  (reader прячется, editor-root занимает всё).
- body.style.zoom — глобальный зум; влияет на все размеры.
- Сохранение настроек дебаунсится (400 мс) — тесты изменений настроек
  требуют паузы.
- Весь пользовательский md проходит DOMPurify — новые теги рендера
  согласовать с санитизацией.
