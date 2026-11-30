import { go } from "./api";
import {
    DEFAULT_MARKERS,
    defaultSettings,
    HIGHLIGHT_PRESETS,
    LEGACY_DEFAULT_MARKERS,
    type ExplorerMode,
    type FileNode,
    type FilterTemplate,
    type MarkerRule,
    type Mask,
    type Settings,
    type SidebarTab,
    type SortMode,
    type TreeView,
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
    /** дерево «Проводника» — все файлы проекта (не только md) */
    treeAll: null as FileNode | null,
    filesAll: [] as string[],
    fileSetAll: new Set<string>(),
    current: null as string | null,
    /** открытые табы (пути); активный — state.current */
    openTabs: [] as string[],
    expanded: new Set<string>(),
    /** папка в фокусе вида «папки» ("" — обзор: только папки) */
    focusDir: "",
    history: [] as HistoryEntry[],
    historyIdx: -1,
    /** история проектов (корни) — назад/вперёд по Ctrl+Alt+←/→ */
    projectHistory: [] as string[],
    projectHistoryIdx: -1,
    /** активная вкладка сайдбара */
    sidebarTab: "explorer" as SidebarTab,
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

/** Режим проводника проекта (по умолчанию — md). */
export function explorerMode(): ExplorerMode {
    const s = state.settings;
    return (s && state.root ? s.explorerMode[state.root] : undefined) ?? "md";
}

/** Вариант отображения дерева проекта (по умолчанию — классическое дерево). */
export function treeView(): TreeView {
    const s = state.settings;
    return (s && state.root ? s.treeView[state.root] : undefined) ?? "tree";
}

/** Сортировка: в md-режиме — из маски, затем sorts; в остальных — sorts. */
export function currentSort(): SortMode {
    if (explorerMode() === "md") {
        const m = activeMask();
        if (m) return m.sort || "name";
    }
    const s = state.settings;
    return (s && state.root ? s.sorts[state.root] : undefined) ?? "name";
}

/** JSON-опции для LoadTree в режиме «Проводник»: все файлы + сортировка. */
export function explorerOptsJson(): string {
    const sort = currentSort();
    return sort === "name" ? `{"all":true}` : JSON.stringify({ all: true, sort });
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

/* ================= доска (закреплённые файлы проекта) ================= */

export function boardFiles(root = state.root ?? ""): string[] {
    const s = state.settings;
    return (s && root ? s.board[root] : undefined) ?? [];
}

export function isBoardPinned(path: string, root = state.root ?? ""): boolean {
    return boardFiles(root).includes(path);
}

export function toggleBoardPin(path: string, root = state.root ?? ""): void {
    const s = state.settings;
    if (!s || !root) return;
    const list = s.board[root] ?? [];
    const idx = list.indexOf(path);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift(path);
    s.board[root] = list.slice(0, 100);
    saveSettings();
}

export function pushHistory(loc: HistoryEntry): void {
    state.history = state.history.slice(0, state.historyIdx + 1);
    state.history.push(loc);
    if (state.history.length > 300) state.history.shift();
    state.historyIdx = state.history.length - 1;
}

/** Запись проекта в историю навигации: «вперёд» обрубается,
 *  переоткрытие текущего проекта не пишется. */
export function pushProjectHistory(root: string): void {
    if (state.root === root) return;
    state.projectHistory = state.projectHistory.slice(0, state.projectHistoryIdx + 1);
    state.projectHistory.push(root);
    state.projectHistoryIdx = state.projectHistory.length - 1;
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

/** Частые (по счётчику открытий, топ-5) и недавние корни — для вью
 *  «Открыть проект» и меню быстрого переключения. */
export function projectLists(): { frequent: string[]; recents: string[] } {
    const s = state.settings;
    const frequent = Object.entries(s?.projectOpens ?? {})
        .filter(([, n]) => n > 1)
        .sort((a, b) => b[1] - a[1] || rootName(a[0]).localeCompare(rootName(b[0]), "ru"))
        .slice(0, 5)
        .map(([root]) => root);
    const recents = (s?.recentRoots ?? []).filter((r) => !frequent.includes(r));
    return { frequent, recents };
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

/** Совпадают ли списки маркеров слово в слово с цветами (порядок важен). */
function sameMarkers(a: MarkerRule[] | undefined, b: MarkerRule[]): boolean {
    if (!a || a.length !== b.length) return false;
    return a.every(
        (m, i) =>
            m.word.trim().toLowerCase() === b[i].word.trim().toLowerCase() &&
            m.color.toLowerCase() === b[i].color.toLowerCase(),
    );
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
        // миграция: «Избранные» → «Доска» (избранные хранились по-проектно);
        // вью «Избранные» удалено, закрепления проектов заменены «Частыми»
        const legacyFav = parsed.favorites as Record<string, string[]> | undefined;
        delete parsed.favorites;
        delete parsed.pinnedProjects;
        delete parsed.projectsExpanded;
        delete parsed.projectsDir;
        delete parsed.favPinnedHidden;
        delete parsed.favCatalogHidden;
        delete parsed.favRecentHidden;
        const s = { ...defaultSettings(), ...(parsed as Partial<Settings>) };
        if (legacyFav) {
            for (const [root, files] of Object.entries(legacyFav)) {
                s.board[root] = [...new Set([...(s.board[root] ?? []), ...files])];
            }
        }
        // миграция: пресеты, появившиеся в новых версиях (методология),
        // отсутствуют в старых настройках — досеваем дефолтные записи
        // (вкл + цвет каталога); правленые записи не трогаются
        for (const p of HIGHLIGHT_PRESETS) {
            if (!s.presets[p.id]) {
                s.presets[p.id] = { enabled: true, color: p.color };
            }
        }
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
        // миграция: дефолтные маркеры до переориентации подсветки на
        // методологию (plan/session упразднены ADR-6) → новые дефолтные;
        // правленые пользователем списки не трогаются
        if (s.markersSeeded && sameMarkers(s.markers, LEGACY_DEFAULT_MARKERS)) {
            s.markers = DEFAULT_MARKERS.map((m) => ({ ...m }));
        }
        // миграция: вкладка «files» и отдельный «md» стали одним «Проводником»
        // (режимы внутри вида), «projects» — вью «Открыть проект»
        const tabMap: Record<string, SidebarTab> = { files: "explorer", md: "explorer", projects: "open" };
        const tabs: SidebarTab[] = ["explorer", "board", "open", "workspace"];
        if (!tabs.includes(s.sidebarTab)) s.sidebarTab = tabMap[s.sidebarTab as string] ?? "explorer";
        return s;
    } catch {
        return defaultSettings();
    }
}
