export interface FileNode {
    name: string;
    /** Относительный путь от корня проекта, разделитель «/» */
    path: string;
    isDir: boolean;
    /** Дата изменения (мс) — для сортировки «по дате» */
    modifiedAt?: number;
    children?: FileNode[];
}

/** Режим сортировки дерева. */
export type SortMode = "name" | "name-desc" | "modified";

/**
 * Именованная маска: glob-правила фильтрации дерева.
 * Правило без «/» сверяется с именем на любой глубине («drafts»),
 * с «/» — с путём от корня («docs/**»). `**` — любое число сегментов.
 */
export interface Mask {
    name: string;
    /** выбранные каталоги: показывать только файлы в них ("" — файлы в корне) */
    dirs: string[];
    /** пусто = показывать всё (кроме exclude) */
    include: string[];
    exclude: string[];
    sort: SortMode;
}

export interface FileContent {
    path: string;
    content: string;
    modifiedAt: number;
}

export interface SearchHit {
    line: number;
    text: string;
}

export interface SearchFileResult {
    path: string;
    count: number;
    hits: SearchHit[];
}

export interface SearchAllResult {
    files: SearchFileResult[];
    total: number;
    fileCount: number;
    truncated: boolean;
    ms: number;
}

export type ThemeName = "dark" | "light";

/* ================= панель «Рабочее пространство» (backlog + архив) ================= */

export interface AgentTaskInfo {
    done: boolean;
    name: string;
    note: string;
}

export interface AgentWaveInfo {
    title: string;
    /** Относительный путь файла волны (forward slashes). */
    file: string;
    tasks: AgentTaskInfo[];
}

/** Снимок рабочей памяти (docs/backlog.md, .agent/archive/) из Go-биндинга Workspace. */
export interface WorkspaceInfo {
    hasAgent: boolean;
    queue: AgentTaskInfo[];
    questions: string[];
    deferred: string[];
    archive: AgentWaveInfo[];
}

/** Папка из каталога проектов (биндинг ListProjects). */
export interface ProjectEntry {
    path: string;
    name: string;
    hasMd: boolean;
}

/** Правило подсветки: слово-маркер в имени файла или папки + цвет. */
export interface MarkerRule {
    word: string;
    color: string;
}

/**
 * Разбивает перечисление через «/» или запятую на отдельные слова:
 * «todo/fixme, wip» → ["todo", "fixme", "wip"].
 */
export function splitWords(input: string): string[] {
    return input
        .split(/[/,]/)
        .map((w) => w.trim())
        .filter(Boolean);
}

/** Встроенная (preset) подсветка известных имён файлов. */
export interface PresetDef {
    id: string;
    /** имена файлов по умолчанию (без пути; сравнение без регистра, «.md» можно опускать) */
    patterns: string[];
    /** подпись в настройках */
    label: string;
    /** цвет по умолчанию */
    color: string;
}

/** Состояние пресета: вкл/выкл + цвет + правленые имена файлов. */
export interface PresetState {
    enabled: boolean;
    color: string;
    /** переопределённые имена файлов; пусто/нет — дефолт из HIGHLIGHT_PRESETS */
    patterns?: string[];
}

/** Встроенные пресеты подсветки (файлы, в имени которых они встречаются). */
export const HIGHLIGHT_PRESETS: PresetDef[] = [
    { id: "agents", patterns: ["agents.md", "agent.md", "readme.md"], label: "AGENTS / README", color: "#e8b93c" },
    { id: "todo", patterns: ["todo.md", "todos.md"], label: "TODO", color: "#e5484d" },
    { id: "changelog", patterns: ["changelog.md", "history.md"], label: "CHANGELOG / HISTORY", color: "#4c9df8" },
    { id: "notes", patterns: ["notes.md", "note.md", "ideas.md", "idea.md"], label: "NOTES / IDEAS", color: "#3fb96f" },
    { id: "plan", patterns: ["plans.md", "plan.md", "roadmaps.md", "roadmap.md"], label: "PLAN / ROADMAP", color: "#a06df5" },
    { id: "journal", patterns: ["daily.md", "dailies.md", "journal.md", "diary.md"], label: "DAILY / JOURNAL", color: "#e872c4" },
];

/**
 * Стартовый набор слов-маркеров — по мотивам рабочих проектов
 * (IdeaScratchpad и др.): планы, сессии, промпты, черновики, тесты.
 */
export const DEFAULT_MARKERS: MarkerRule[] = [
    { word: "agent", color: "#e8b93c" },   // AGENTS.md, .agent/, AgentTest.local.md
    { word: "prompt", color: "#3fb96f" },  // prompts.md
    { word: "plan", color: "#a06df5" },    // plan.md, plan-session_*.md
    { word: "session", color: "#4c9df8" }, // session.md, plan-session_*.md
    { word: "notes", color: "#e872c4" },   // NOTES.md
    { word: "draft", color: "#e5484d" },   // черновики
    { word: "test", color: "#98a1ab" },    // тестовые файлы и папки
];

/**
 * Шаблон фильтра: допустимые для просмотра папки + слова-маркеры.
 * Глобальный (не привязан к проекту); применяется из меню фильтра:
 * оставляет в дереве только файлы выбранных папок и подменяет
 * слова-маркеры на свои.
 */
export interface FilterTemplate {
    name: string;
    /** папки с файлами, которые остаются видимыми (пути от корня, «/»-разделитель, "" — файлы в корне) */
    dirs: string[];
    /** слова-маркеры шаблона (пусто — действуют общие) */
    markers: MarkerRule[];
}

export interface Settings {
    theme: ThemeName;
    lastProject: string | null;
    recentRoots: string[];
    /** проект → последний открытый файл */
    lastFiles: Record<string, string>;
    /** проект → открытые табы (пути) */
    lastTabs: Record<string, string[]>;
    /** проект → недавние файлы */
    recents: Record<string, string[]>;
    /** проект → развёрнутые папки дерева */
    expanded: Record<string, string[]>;
    /** проект → именованные маски фильтрации */
    masks: Record<string, Mask[]>;
    /** проект → имя активной маски ("" или нет записи = все файлы) */
    activeMask: Record<string, string>;
    /** проект → сортировка дерева без маски */
    sorts: Record<string, SortMode>;
    /** проект → избранные файлы */
    favorites: Record<string, string[]>;
    /** проект → использовать дефолтный фильтр (корень + .agent + docs) */
    useDefaultFilter: Record<string, boolean>;
    /** закреплённые папки проектов (абсолютные пути) */
    pinnedProjects: string[];
    /** закреплённый проект → развёрнутые папки его дерева */
    projectsExpanded: Record<string, string[]>;
    /** слова-маркеры: подсветка файлов и папок, в имени которых они встречаются */
    markers: MarkerRule[];
    /** встроенные пресеты подсветки: id → вкл/выкл + цвет + правленые имена */
    presets: Record<string, PresetState>;
    /** шаблоны фильтров: допустимые папки + слова-маркеры */
    templates: FilterTemplate[];
    /** проект → имя активного шаблона фильтра */
    activeTemplate: Record<string, string>;
    /** стартовый набор маркеров уже добавлен (не сеять повторно) */
    markersSeeded?: boolean;
    /** активная вкладка сайдбара */
    sidebarTab: "files" | "projects" | "workspace";
    sidebarWidth: number;
    sidebarHidden: boolean;
    tocHidden: boolean;
    /** превью рядом с редактором (side-by-side) */
    splitPreview: boolean;
    zoom: number;
    /** каталог с папками проектов для вкладки «Избранные» ("" — не задан) */
    projectsDir: string;
    /** секция закреплённых проектов свёрнута */
    favPinnedHidden: boolean;
    /** секция каталога проектов свёрнута */
    favCatalogHidden: boolean;
    /** секция недавних свёрнута */
    favRecentHidden: boolean;
}

export function defaultSettings(): Settings {
    return {
        theme: "dark",
        lastProject: null,
        recentRoots: [],
        lastFiles: {},
        lastTabs: {},
        recents: {},
        expanded: {},
        masks: {},
        activeMask: {},
        sorts: {},
        favorites: {},
        useDefaultFilter: {},
        pinnedProjects: [],
        projectsExpanded: {},
        markers: DEFAULT_MARKERS.map((m) => ({ ...m })),
        presets: Object.fromEntries(
            HIGHLIGHT_PRESETS.map((p) => [p.id, { enabled: true, color: p.color }]),
        ),
        templates: [],
        activeTemplate: {},
        sidebarTab: "files",
        sidebarWidth: 280,
        sidebarHidden: false,
        tocHidden: false,
        splitPreview: false,
        zoom: 1,
        projectsDir: "",
        favPinnedHidden: false,
        favCatalogHidden: false,
        favRecentHidden: false,
    };
}
