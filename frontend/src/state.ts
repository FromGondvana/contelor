import { go } from "./api";
import {
    DEFAULT_MARKERS,
    defaultSettings,
    type FileNode,
    type FilterTemplate,
    type Mask,
    type Settings,
    type SortMode,
} from "./types";

export interface HistoryEntry {
    path: string;
    anchor?: string;
    scrollTop?: number;
}

/** Глобальное состояние приложения. */
export const state = {
    version: "", // версия из Go-биндинга (заполняется при старте)
    settings: null as Settings | null,
    root: null as string | null,
    projectName: "",
    tree: null as FileNode | null,
    files: [] as string[],
    fileSet: new Set<string>(),
    current: null as string | null,
    /** открытые табы (пути); активный — state.current */
    openTabs: [] as string[],
    expanded: new Set<string>(),
    history: [] as HistoryEntry[],
    historyIdx: -1,
    /** активная вкладка сайдбара */
    sidebarTab: "files" as "files" | "projects" | "workspace",
    /** кэш md-деревьев закреплённых проектов (путь → дерево) */
    projectTrees: new Map<string, FileNode>(),
};

/* ================= маски, шаблоны и сортировка ================= */

/** Активная маска проекта (или null — показывать все файлы). */
export function activeMask(): Mask | null {
    const s = state.settings;
    if (!s || !state.root) return null;
    const name = s.activeMask[state.root];
    if (!name) return null;
    return (s.masks[state.root] ?? []).find((m) => m.name === name) ?? null;
}

/** Активный шаблон фильтра проекта (или null). */
export function activeTemplate(): FilterTemplate | null {
    const s = state.settings;
    if (!s || !state.root) return null;
    const name = s.activeTemplate?.[state.root];
    if (!name) return null;
    return (s.templates ?? []).find((t) => t.name === name) ?? null;
}

/** Сортировка без маски (по умолчанию — по имени). */
export function currentSort(): SortMode {
    const m = activeMask();
    if (m) return m.sort || "name";
    const s = state.settings;
    return (s && state.root ? s.sorts[state.root] : undefined) ?? "name";
}

/** JSON-опции для LoadTree: шаблон, активная маска, дефолтный фильтр либо сортировка. */
export function treeOptsJson(): string {
    // шаблон фильтра: только допустимые папки (сортировка — общая по проекту)
    const tpl = activeTemplate();
    if (tpl) {
        return JSON.stringify({ dirs: tpl.dirs, sort: currentSort() });
    }
    const m = activeMask();
    if (m) {
        return JSON.stringify({
            include: m.include,
            exclude: m.exclude,
            dirs: m.dirs ?? [],
            sort: m.sort ?? "name",
        });
    }
    const s = state.settings;
    if (s && state.root && s.useDefaultFilter[state.root]) {
        // дефолтный фильтр: корневые md + каталоги .agent и docs
        return JSON.stringify({ dirs: ["", ".agent", "docs"], sort: currentSort() });
    }
    const sort = currentSort();
    return sort === "name" ? "" : JSON.stringify({ sort });
}

/* ================= избранное ================= */

export function favorites(root = state.root ?? ""): string[] {
    const s = state.settings;
    return (s && root ? s.favorites[root] : undefined) ?? [];
}

export function isFavorite(path: string, root = state.root ?? ""): boolean {
    return favorites(root).includes(path);
}

export function toggleFavorite(path: string, root = state.root ?? ""): void {
    const s = state.settings;
    if (!s || !root) return;
    const list = s.favorites[root] ?? [];
    const idx = list.indexOf(path);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift(path);
    s.favorites[root] = list.slice(0, 50);
    saveSettings();
}

export function pushHistory(loc: HistoryEntry): void {
    state.history = state.history.slice(0, state.historyIdx + 1);
    state.history.push(loc);
    if (state.history.length > 300) state.history.shift();
    state.historyIdx = state.history.length - 1;
}

/* ================= события перерисовки дерева ================= */

type TreeListener = () => void;
const treeListeners: TreeListener[] = [];

/** Подписка на перерисовку дерева файлов (для синхронной подсветки). */
export function onTreeRender(fn: TreeListener): void {
    treeListeners.push(fn);
}

/** Вызывается после renderTree(). */
export function emitTreeRendered(): void {
    for (const fn of treeListeners) fn();
}

export function rootName(p: string): string {
    const norm = p.replace(/[\\/]+$/, "");
    const i = Math.max(norm.lastIndexOf("\\"), norm.lastIndexOf("/"));
    return i >= 0 ? norm.slice(i + 1) : norm;
}

let saveTimer: number | undefined;

/** Отложенное сохранение настроек. */
export function saveSettings(): void {
    const s = state.settings;
    if (!s) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
        go()
            .SaveSettings(JSON.stringify(s))
            .catch(() => {});
    }, 400);
}

export async function loadSettings(): Promise<Settings> {
    try {
        const raw = await go().GetSettings();
        const parsed = JSON.parse(raw || "{}") as Record<string, unknown>;
        // миграция: старый agentsHighlight (AGENTS/README) → пресет «agents»
        if (parsed.agentsHighlight && !parsed.presets) {
            parsed.presets = { agents: parsed.agentsHighlight };
        }
        delete parsed.agentsHighlight;
        const s = { ...defaultSettings(), ...(parsed as Partial<Settings>) };
        // миграция: однократный посев стартовых маркеров (пользовательские сохраняются)
        if (!s.markersSeeded) {
            const have = new Set(
                (s.markers ?? []).map((m) => m.word.trim().toLowerCase()),
            );
            const add = DEFAULT_MARKERS.filter(
                (d) => !have.has(d.word.toLowerCase()),
            ).map((d) => ({ ...d }));
            if (add.length) s.markers = [...(s.markers ?? []), ...add];
            s.markersSeeded = true;
        }
        // миграция: панель «Состояние» заменена «Рабочим пространством»
        const tabs: Settings["sidebarTab"][] = ["files", "projects", "workspace"];
        if (!tabs.includes(s.sidebarTab)) s.sidebarTab = "files";
        return s;
    } catch {
        return defaultSettings();
    }
}
