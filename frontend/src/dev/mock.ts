/**
 * DEV ONLY: заглушка Wails-рантайма.
 * Активируется только запросом с ?mock (см. main.ts) — в обычной сборке не загружается.
 * Позволяет гонять UI в обычном браузере (vite dev) на встроенных фикстурных проектах.
 */
import type { FileContent, FileNode, SearchAllResult } from "../types";

const FIXTURE_ROOT = "C:\\demo-project";
const CATALOG_DIR = "C:\\my-projects";

/** проект → относительные пути → содержимое */
const allProjects: Record<string, Record<string, string>> = {
    [FIXTURE_ROOT]: {
        "AGENTS.md": `# AGENTS.md

Правила для агентов, работающих с проектом **demo-project**.

## Стиль кода

- Go: пакет без подчёркиваний, ошибки оборачивать через \`%w\`
- TypeScript: strict, без \`any\`
- Комментарии — по-русски, коротко

## Проверки

- [x] \`npm run build\` собирается без ошибок
- [ ] линтер подключён в CI
- [ ] e2e-прогон перед релизом

> Держите AGENTS.md в актуальном состоянии — это договор между людьми и агентами.
`,
        "NOTES-agent.md": `# Заметки агента

Черновик наблюдений. Файл подсвечивается маркером «agent» в дереве.

1. Палитра Ctrl+P ищет по имени и пути
2. Поиск Ctrl+Shift+F ищет по содержимому
3. Маски фильтруют дерево по glob-правилам

| Комбинация | Действие |
| --- | --- |
| \`Ctrl+P\` | быстрый переход |
| \`Ctrl+E\` | редактор |
| \`F5\` | обновить |
`,
        "README.md": `# demo-project

Демонстрационный проект для проверки интерфейса Contelor в браузере (\`?mock\`).

## Что внутри

- [README.md](README.md) — этот файл
- [docs/guide.md](docs/guide.md) — полный тур по возможностям
- [docs/deep/nested.md](docs/deep/nested.md) — вложенный файл
- [AGENTS.md](AGENTS.md) — правила для агентов
- \`main.go\`, \`package.json\` — код, видимый в режимах «Полный» и «Код»

## Быстрый старт

\`\`\`bash
wails dev      # запуск в режиме разработки
wails build    # сборка релиза
\`\`\`
`,
        "docs/guide.md": `# Путеводитель по Contelor

Contelor — IDE-подобная панель контекста для агентских проектов.

## Зачем он

Репозитории пестрят \`README.md\`, \`AGENTS.md\`, заметками в \`docs/\` — читать их в IDE неудобно, а на GitHub — медленно. Contelor открывает папку целиком и показывает дерево, оглавление и статью.

## Чтение

- **Дерево файлов** — слева, режимы «Полный / MD / Код / Ассеты», плюс «Доска» с закреплёнными файлами
- **Оглавление** — справа, строится по заголовкам h1–h4
- **История** — Alt+← / Alt+→, как в браузере

## Заголовки всех уровней

### Третий уровень

Четыре пробела отступа, как в оглавлении.

#### Четвёртый уровень

Текст после четвёртого уровня заголовка.

## Оформление

Абзацы разделяются пустой строкой. **Полужирный**, *курсив*, \`инлайн-код\`, [ссылка на файл](docs/deep/nested.md), [внешняя ссылка](https://wails.io).

> Цитата выделяется слева акцентной полосой.

### Код

\`\`\`go
func main() {
    app := NewApp()
    if err := app.Run(); err != nil {
        log.Fatalf("ошибка запуска: %v", err)
    }
}
\`\`\`

\`\`\`typescript
const settings = await loadSettings();
applyTheme(settings.theme);
\`\`\`

### Таблица

| Раздел | Строк | Статус |
| --- | --- | --- |
| Введение | 12 | готово |
| Чтение | 30 | готово |
| Экспорт | 8 | в работе |

### Списки задач

- [x] структура дерева
- [x] оглавление
- [x] поиск и замена
- [ ] темы оформления
- [ ] плагины

## Экспорт

Кнопка «Экспорт» сохраняет статью отдельным HTML-файлом со всеми стилями.

## Заключение

Длинный файл нужен, чтобы проверить прокрутку, оглавление и полосу прогресса. Прокрутите до конца — и попробуйте вернуться через оглавление.
`,
        "docs/deep/nested.md": `# Вложенный файл

Файл на глубине \`docs/deep/\` — проверка крошек и раскрытия дерева.

## Переходы

- [наверх, к README](../../README.md)
- [к путеводителю](../guide.md)

## Код

\`\`\`json
{
    "name": "demo-project",
    "reader": "contelor",
    "nested": true
}
\`\`\`
`,
        ".agent/rules/style.md": `# Правила стиля

Служебный файл для агентов.

- Заголовки — смысловые, без «Введение»
- Код сопровождать пояснением
- Таблицы — для сравнений
`,
        ".agent/archive/w1.md": `## Волна 1 — Демо

- [x] **Каркас интерфейса** — окно открывается.
`,
        "BACKLOG.md": `# Backlog — очередь работ

Верх очереди — что дальше.

## Очередь

- **Подсветка дерева** — пресеты и маркеры под методологию.
  Критерий: имена методологии подсвечены.

## Вопросы владельцу

- Проверить подсветку код-файлов в «Проводнике».

## Отложенные идеи

- Валидатор структуры проекта.
`,
        ".agent/decisions.md": `# Решения

Журнал нетривиальных решений (ADR).

## ADR-1 — Демо-решение — 23.11.26

- **Статус:** принято
- **Контекст:** демонстрация подсветки decisions.md в дереве.
- **Решение:** файл-фикстура в mock-рантайме.
- **Последствия:** подсветка DECISIONS проверяется в браузере.
`,
        "main.go": `package main

import "fmt"

func main() {
    fmt.Println("demo-project: код виден в режимах «Полный» и «Код», редактируется только md")
}
`,
        "package.json": `{
  "name": "demo-project",
  "private": true,
  "scripts": {
    "build": "vite build"
  }
}
`,
        "assets/logo.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <circle cx="12" cy="12" r="10" fill="#2F6FEB"/>
  <path d="M7 12h10M12 7v10" stroke="#fff" stroke-width="2"/>
</svg>
`,
        "db/items.json": `{
    "sword": { "name": "Меч", "damage": 12, "price": 150 },
    "shield": { "name": "Щит", "armor": 8, "price": 120 }
}
`,
        "db/quests/README.md": `# Квесты базы данных

Файл внутри папки \`db/\` — виден в режиме «Game DB».
`,
        "gamedata/spawns.md": `# Точки спавна

Папка \`gamedata/\` — тоже папка базы данных.
`,
        "LICENSE": `MIT License

Демонстрационный файл-фикстура: текст без расширения — виден
в режиме «Полный», в режимах «Код» и «Ассеты» не показывается.
`,
    },
    "C:\\my-projects\\blog": {
        "README.md": `# Блог

Личные заметки и черновики постов. Проект для проверки каталога проектов и превью при наведении.

## Разделы

- [posts/first-post.md](posts/first-post.md)
- [ideas.md](ideas.md)
`,
        "posts/first-post.md": `# Первый пост

Черновик первого поста в блоге.

## План

- вступление
- основная часть
- выводы
`,
        "ideas.md": `# Идеи постов

Список тем для будущих публикаций.

1. Как читать Markdown с комфортом
2. Локальные ридеры против облаков
3. Структура репозитория для агентов
`,
    },
    "C:\\my-projects\\notes-journal": {
        "README.md": `# Журнал заметок

Ежедневные рабочие заметки по неделям.

- [2025/week-46.md](2025/week-46.md) — текущая неделя
`,
        "2025/week-46.md": `# Неделя 46

## Понедельник

- ревью пул-реквестов
- план на спринт

## Вторник

- рефакторинг масок фильтрации
`,
    },
    "C:\\my-projects\\empty-proj": {
        "todo.txt": "в этой папке нет md — не показывается в каталоге",
    },
};

/** Глубокая сортировка: папки, затем файлы, по имени. */
function sortNode(n: FileNode): FileNode {
    return {
        ...n,
        children: n.children
            ?.map(sortNode)
            .sort(
                (a, b) =>
                    Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name, "ru"),
            ),
    };
}

/** Строит FileNode из списка относительных путей файлов. */
function treeFromPaths(rootNameStr: string, paths: Record<string, string>): FileNode {
    const rootNode: FileNode = { name: rootNameStr, path: "", isDir: true, children: [] };
    for (const p of Object.keys(paths)) {
        const parts = p.split("/");
        let node = rootNode;
        parts.forEach((part, idx) => {
            const rel = parts.slice(0, idx + 1).join("/");
            if (idx === parts.length - 1) {
                node.children!.push({ name: part, path: rel, isDir: false, modifiedAt: 1763200000000 });
            } else {
                let dir = node.children!.find((c) => c.isDir && c.name === part);
                if (!dir) {
                    dir = { name: part, path: rel, isDir: true, children: [] };
                    node.children!.push(dir);
                }
                node = dir;
            }
        });
    }
    return sortNode(rootNode);
}

const listeners: Record<string, ((...args: unknown[]) => void)[]> = {};

function emit(name: string, ...args: unknown[]): void {
    for (const cb of listeners[name] ?? []) cb(...args);
}

function normRel(rel: string): string {
    return rel.replace(/\\/g, "/").replace(/^\/+/, "");
}

function sourcesFor(root: string): Record<string, string> {
    return allProjects[root] ?? {};
}

const app = {
    Version: async (): Promise<string> => "0.1.0-mock",

    Workspace: async (root: string): Promise<string> => {
        if (root !== FIXTURE_ROOT) {
            return JSON.stringify({
                hasAgent: false,
                queue: [],
                questions: [],
                deferred: [],
                archive: [],
            });
        }
        return JSON.stringify({
            hasAgent: true,
            queue: [
                {
                    done: false,
                    name: "Режимы сайдбара",
                    note: "Проводник / MD-проводник / Доска.",
                },
                {
                    done: false,
                    name: "«Избранные» → «Доска»",
                    note: "Избранное переделать в закрепления.",
                },
            ],
            questions: ["Вопрос из мока?"],
            deferred: ["Идея из мока — 23.11.26"],
            archive: [
                {
                    title: "Волна 1 — Демо",
                    file: ".agent/archive/w1.md",
                    tasks: [
                        {
                            done: true,
                            name: "Каркас интерфейса",
                            note: "Готово, когда: окно открывается.",
                        },
                    ],
                },
            ],
        });
    },

    // 1-й вызов — открытие проекта; последующие — выбор каталога проектов
    ChooseFolder: ((): ((title: string) => Promise<string>) => {
        let calls = 0;
        return async (_title: string): Promise<string> => {
            calls++;
            return calls === 1 ? FIXTURE_ROOT : CATALOG_DIR;
        };
    })(),

    LoadTree: async (root: string, optsJson: string): Promise<FileNode> => {
        const src = sourcesFor(root);
        if (!Object.keys(src).length) throw new Error(`папка недоступна: ${root}`);
        // {"all":true} — режим «Проводник»: все файлы, не только md
        let opts: { all?: boolean } = {};
        try {
            opts = JSON.parse(optsJson || "{}") as { all?: boolean };
        } catch {
            // без опций — только md
        }
        const entries = opts.all
            ? src
            : Object.fromEntries(
                  Object.entries(src).filter(([p]) => /\.(md|markdown)$/i.test(p)),
              );
        const i = Math.max(root.lastIndexOf("\\"), root.lastIndexOf("/"));
        return treeFromPaths(i >= 0 ? root.slice(i + 1) : root, entries);
    },

    ReadFile: async (root: string, rel: string): Promise<FileContent> => {
        const key = normRel(rel);
        const src = sourcesFor(root)[key];
        if (src === undefined) throw new Error(`файл не найден: ${rel}`);
        return { path: key, content: src, modifiedAt: 1763200000000 };
    },

    ReadFileBase64: async (_root: string, rel: string): Promise<string> => {
        throw new Error(`изображение недоступно в моке: ${rel}`);
    },

    SearchFiles: async (root: string, query: string): Promise<string[]> => {
        const q = query.toLowerCase();
        return Object.keys(sourcesFor(root))
            .filter((p) => p.toLowerCase().includes(q))
            .sort();
    },

    SearchAll: async (root: string, query: string): Promise<SearchAllResult> => {
        const t0 = performance.now();
        const q = query.toLowerCase();
        const files: SearchAllResult["files"] = [];
        let total = 0;
        for (const path of Object.keys(sourcesFor(root)).sort()) {
            const hits: { line: number; text: string }[] = [];
            const lines = sourcesFor(root)[path]!.split(/\r?\n/);
            for (let i = 0; i < lines.length && hits.length < 20; i++) {
                if (lines[i]!.toLowerCase().includes(q)) {
                    hits.push({ line: i + 1, text: lines[i]!.trim().slice(0, 200) });
                }
            }
            if (hits.length) {
                files.push({ path, count: hits.length, hits });
                total += hits.length;
            }
        }
        return {
            files,
            total,
            fileCount: files.length,
            truncated: false,
            ms: Math.max(1, Math.round(performance.now() - t0)),
        };
    },

    GetSettings: async (): Promise<string> =>
        window.localStorage.getItem("contelor-mock-settings") ?? "{}",

    SaveSettings: async (json: string): Promise<void> => {
        window.localStorage.setItem("contelor-mock-settings", json);
    },

    StartWatch: async (): Promise<void> => {},
    StopWatch: async (): Promise<void> => {},

    OpenExternal: async (url: string): Promise<void> => {
        window.open(url, "_blank", "noopener");
    },

    SetWindowTitle: async (title: string): Promise<void> => {
        document.title = title;
    },

    TakeStartupFile: async (): Promise<string> => "",

    WriteFile: async (root: string, rel: string, content: string): Promise<void> => {
        sourcesFor(root)[normRel(rel)] = content;
        emit("fs:changed");
    },

    CreateFile: async (root: string, rel: string): Promise<void> => {
        // md — с шаблоном заголовка, остальные — пустые (как в edit.go)
        const tpl = /\.markdown?$/i.test(rel) ? `# ${rel.split("/").pop()}\n\n` : "";
        sourcesFor(root)[normRel(rel)] = tpl;
        emit("fs:changed");
    },

    CreateFolder: async (): Promise<void> => {},

    RenameEntry: async (root: string, rel: string, newName: string): Promise<void> => {
        const src = sourcesFor(root);
        const key = normRel(rel);
        const content = src[key];
        if (content === undefined) throw new Error(`файл не найден: ${rel}`);
        const parts = key.split("/");
        parts[parts.length - 1] = newName;
        src[parts.join("/")] = content;
        delete src[key];
        emit("fs:changed");
    },

    DeleteEntry: async (root: string, rel: string): Promise<void> => {
        delete sourcesFor(root)[normRel(rel)];
        emit("fs:changed");
    },

    ExportHTML: async (fileName: string): Promise<string> => {
        console.info("[mock] ExportHTML:", fileName);
        return "";
    },

    ReplaceInFiles: async (
        root: string,
        query: string,
        replacement: string,
        files: string[],
        caseSensitive: boolean,
    ): Promise<number> => {
        const src = sourcesFor(root);
        let n = 0;
        for (const f of files) {
            const key = normRel(f);
            const content = src[key];
            if (content === undefined) continue;
            if (caseSensitive) {
                n += content.split(query).length - 1;
                src[key] = content.split(query).join(replacement);
            } else {
                const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
                n += (content.match(re) ?? []).length;
                src[key] = content.replace(re, () => replacement);
            }
        }
        emit("fs:changed");
        return n;
    },
};

window.go = { main: { App: app } };

window.runtime = {
    EventsOn: (name: string, cb: (...data: never[]) => void) => {
        (listeners[name] ??= []).push(cb as (...args: unknown[]) => void);
    },
    OnFileDrop: () => {},
    WindowSetTitle: (title: string) => {
        document.title = title;
    },
    ClipboardSetText: async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            return false;
        }
    },
};

console.info("[mock] Wails runtime стаб активирован (?mock)");
