import { go, errMsg } from "../api";
import {
    state,
    saveSettings,
    isBoardPinned,
    toggleBoardPin,
    emitTreeRendered,
    explorerMode,
    treeView,
} from "../state";
import type { ExplorerMode, FileNode } from "../types";
import { filterTreeByMode } from "../filekind";
import { openFile } from "./viewer";
import { renderBoard } from "./board";
import { icons } from "./icons";
import { cssEscape, escAttr, escHtml } from "./util";
import { showCtxMenu, type CtxItem } from "./ctxmenu";
import { askConfirm, askName } from "./ask";
import { toast } from "./toast";
import { refreshAll, flatten } from "../project";
import { rowHighlight } from "./highlight";

const treeEl = document.getElementById("tree")!;

/** Подсказка пустого дерева по режиму проводника. */
const EMPTY_TEXT: Record<ExplorerMode, string> = {
    full: "В этой папке нет файлов",
    md: "В этой папке нет .md файлов",
    gamedb: "В проекте нет папок базы данных (database, db, data, gamedata)",
    code: "В проекте нет файлов кода",
    assets: "В проекте нет ассетов",
};

/** Дерево активного режима: md — с масками (с бэкенда), остальные —
 *  фильтр дерева всех файлов по классу файлов (клиентский). */
function currentTree(): FileNode | null {
    const mode = explorerMode();
    if (mode === "md") return state.tree;
    if (!state.treeAll) return null;
    return filterTreeByMode(state.treeAll, mode);
}

/** Файлы активного режима проводника (плоский список путей) — палитра и проверки. */
export function currentModeFiles(): string[] {
    const tree = currentTree();
    return tree ? flatten(tree).files : [];
}

/** Рисует дерево файлов заново (вариант отображения — из настроек проекта). */
export function renderTree(): void {
    const tree = currentTree();
    if (!tree) {
        treeEl.innerHTML = `<div class="tree-empty">${icons.folder}<span>Папка не открыта</span></div>`;
        return;
    }
    if (treeView() === "focus") {
        renderFocusTree(tree);
        return;
    }
    if (!flatten(tree).files.length) {
        treeEl.innerHTML = `<div class="tree-empty">${icons.file}<span>${EMPTY_TEXT[explorerMode()]}</span></div>`;
        return;
    }
    const rows: string[] = [];
    emitNode(tree, 0, rows);
    treeEl.innerHTML = rows.join("");
    highlightActive();
    emitTreeRendered();
}

function emitNode(n: FileNode, depth: number, rows: string[]): void {
    const hl = rowHighlight(n.name, n.isDir);
    if (n.isDir) {
        const open = state.expanded.has(n.path);
        rows.push(
            `<div class="tree-row dir${open ? " open" : ""}${hl.cls ? " " + hl.cls : ""}" data-path="${escHtml(n.path)}" data-dir="1" style="--d:${depth}${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
                `<span class="tree-chev">${icons.chev}</span>${icons.folder}` +
                `<span class="tree-name">${escHtml(n.name)}</span></div>`,
        );
        if (open) {
            for (const c of n.children ?? []) emitNode(c, depth + 1, rows);
        }
    } else {
        rows.push(fileRow(n, depth));
    }
}

function fileRow(n: FileNode, depth: number): string {
    const hl = rowHighlight(n.name, false);
    const pin = isBoardPinned(n.path);
    return (
        `<div class="tree-row file${pin ? " pinned" : ""}${hl.cls ? " " + hl.cls : ""}" data-path="${escHtml(n.path)}" style="--d:${depth}${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
            `${icons.file}<span class="tree-name">${escHtml(n.name)}</span>` +
            (pin ? `<span class="tree-pin">${icons.pin}</span>` : "") +
            `</div>`
    );
}

/* ================= вид «папки»: фокус на одной папке ================= */

/**
 * Отрисовка вида «папки»: без фокуса — только папки; с фокусом — шапка
 * (имя папки), под ней содержимое, ниже папки-соседи полупрозрачным.
 */
function renderFocusTree(tree: FileNode): void {
    // фокус валиден, пока папка есть в проекте (не зависит от режима);
    // исчезнувшую папку заменяет ближайший существующий предок
    if (state.focusDir && !isDirIn(state.treeAll, state.focusDir)) {
        state.focusDir = nearestExistingDir(state.focusDir);
        persistFocus();
    }
    const rows: string[] = [];
    if (!state.focusDir) {
        // обзор корня: только папки, файлы корня не показываются
        const dirs = (tree.children ?? []).filter((c) => c.isDir);
        if (!dirs.length) {
            treeEl.innerHTML = `<div class="tree-empty">${icons.folder}<span>В проекте нет папок</span></div>`;
            return;
        }
        for (const d of dirs) rows.push(focusDirRow(d, ""));
    } else {
        renderFocusFolder(tree, rows);
    }
    treeEl.innerHTML = rows.join("");
    highlightActive();
    emitTreeRendered();
}

/** Шапка фокусной папки + её содержимое + полупрозрачные папки-соседи. */
function renderFocusFolder(modeTree: FileNode, rows: string[]): void {
    const focus = state.focusDir;
    const name = focus.split("/").pop()!;
    // шапка: имя папки, клик — на уровень вверх
    const hl = rowHighlight(name, true);
    rows.push(
        `<div class="tree-row dir focus-head${hl.cls ? " " + hl.cls : ""}" data-path="${escHtml(focus)}" data-dir="1" data-up="1" style="--d:0${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
            `<span class="tree-chev">${icons.chev}</span>${icons.folderOpen}` +
            `<span class="tree-name">${escHtml(name)}</span></div>`,
    );
    // содержимое папки в текущем режиме; пусто — подсказка
    const children = findNode(modeTree, focus)?.children ?? [];
    if (!children.length) {
        rows.push(`<div class="focus-empty">${EMPTY_TEXT[explorerMode()]}</div>`);
    } else {
        for (const c of children) rows.push(focusChildRow(c));
    }
    // соседи: папки того же уровня — полупрозрачные, клик переключает фокус
    const parentPath = focus.split("/").slice(0, -1).join("/");
    const parent = parentPath ? findNode(modeTree, parentPath) : modeTree;
    const siblings = (parent?.children ?? []).filter((c) => c.isDir && c.path !== focus);
    if (siblings.length) {
        rows.push(`<div class="focus-sep"></div>`);
        for (const s of siblings) rows.push(focusDirRow(s, "dim"));
    }
}

/** Строка содержимого фокусной папки: подпапка — вход, файл — открытие. */
function focusChildRow(n: FileNode): string {
    return n.isDir ? focusDirRow(n, "") : fileRow(n, 0);
}

/** Строка папки вида «папки» (вход по клику); dim — полупрозрачный сосед. */
function focusDirRow(n: FileNode, cls: string): string {
    const hl = rowHighlight(n.name, true);
    return (
        `<div class="tree-row dir focus-dir${cls ? " " + cls : ""}${hl.cls ? " " + hl.cls : ""}" data-path="${escHtml(n.path)}" data-dir="1" style="--d:0${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
            `${icons.folder}<span class="tree-name">${escHtml(n.name)}</span></div>`
    );
}

/** Папка с таким путём есть в дереве (null-дерево — нет). */
function isDirIn(tree: FileNode | null, path: string): boolean {
    return !!tree && findNode(tree, path)?.isDir === true;
}

/** Ближайший существующий предок-папка пути (по дереву всех файлов). */
function nearestExistingDir(path: string): string {
    const parts = path.split("/").filter(Boolean);
    while (parts.length) {
        const p = parts.join("/");
        if (isDirIn(state.treeAll, p)) return p;
        parts.pop();
    }
    return "";
}

/** Смена фокусной папки вида «папки» (запоминается по проекту). */
function setFocus(path: string): void {
    state.focusDir = path;
    persistFocus();
    renderTree();
}

function persistFocus(): void {
    const s = state.settings;
    if (!s || !state.root) return;
    s.focusDir[state.root] = state.focusDir;
    saveSettings();
}

/* ================= клики ================= */

treeEl.addEventListener("click", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".tree-row");
    if (!row) return;
    const path = row.dataset.path ?? "";
    if (row.dataset.dir) {
        if (treeView() === "focus") {
            // вид «папки»: клик по папке — вход, по шапке — уровень вверх
            setFocus(row.dataset.up ? path.split("/").slice(0, -1).join("/") : path);
        } else if (state.expanded.has(path)) {
            state.expanded.delete(path);
            persistExpanded();
            renderTree();
        } else {
            state.expanded.add(path);
            persistExpanded();
            renderTree();
        }
    } else {
        void openFile(path);
    }
});

/* ================= контекстное меню ================= */

treeEl.addEventListener("contextmenu", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".tree-row");
    if (!row || !state.root) return;
    e.preventDefault();
    const path = row.dataset.path ?? "";
    const isDir = row.dataset.dir === "1";
    const pin = !isDir && isBoardPinned(path);
    const items: CtxItem[] = [];
    if (isDir) {
        items.push(
            { id: "newfile", icon: icons.filePlus, label: "Новый файл" },
            { id: "newfolder", icon: icons.folderPlus, label: "Новая папка" },
            { id: "", icon: "", label: "", sep: true },
        );
    }
    if (!isDir) {
        items.push(
            { id: "open", icon: icons.file, label: "Открыть" },
            {
                id: "board",
                icon: icons.pin,
                label: pin ? "Убрать с доски" : "Закрепить на доске",
            },
        );
    }
    items.push(
        { id: "rename", icon: icons.pencil, label: "Переименовать" },
        { id: "delete", icon: icons.trash, label: "Удалить", danger: true },
    );
    showCtxMenu(e.clientX, e.clientY, items, (id) => {
        void handleMenu(id, path, isDir);
    });
});

async function handleMenu(id: string, path: string, isDir: boolean): Promise<void> {
    if (!state.root) return;
    const root = state.root;
    try {
        switch (id) {
            case "open":
                await openFile(path);
                break;
            case "board":
                toggleBoardPin(path);
                renderTree();
                renderBoard(); // синхронизировать вью доски, если она открыта
                break;
            case "newfile":
                await newEntry(root, path, true);
                break;
            case "newfolder":
                await newEntry(root, path, false);
                break;
            case "rename": {
                const old = path.split("/").pop()!;
                const name = await askName({
                    title: isDir ? "Переименовать папку" : "Переименовать файл",
                    value: old,
                    okLabel: "Переименовать",
                });
                if (!name || name === old) return;
                await go().RenameEntry(root, path, name);
                toast("Переименовано", "success");
                await refreshAll();
                break;
            }
            case "delete": {
                const name = path.split("/").pop()!;
                const ok = await askConfirm({
                    title: isDir ? `Удалить папку «${name}»?` : `Удалить файл «${name}»?`,
                    text: isDir ? "Папка будет удалена со всем содержимым." : undefined,
                    okLabel: "Удалить",
                    danger: true,
                });
                if (!ok) return;
                await go().DeleteEntry(root, path);
                toast("Удалено", "success");
                await refreshAll();
                break;
            }
        }
    } catch (e) {
        toast(errMsg(e));
    }
}

/** Новый файл/папка: в выбранной папке или рядом с файлом. */
async function newEntry(root: string, path: string, isFile: boolean): Promise<void> {
    // целевая папка: для файла — родитель, для папки — сама папка
    const inDir = isDirPath(path) || !path ? path : path.split("/").slice(0, -1).join("/");
    const dirPrefix = inDir ? inDir + "/" : "";
    const name = await askName({
        title: isFile ? "Новый файл в «" + (inDir || state.projectName) + "»" : "Новая папка в «" + (inDir || state.projectName) + "»",
        placeholder: isFile ? "заметка.md" : "папка",
        okLabel: "Создать",
    });
    if (!name) return;
    const rel = dirPrefix + name;
    if (isFile) {
        await go().CreateFile(root, rel);
        await refreshAll();
        ensureExpanded(rel);
        renderTree();
        await openFile(rel);
    } else {
        await go().CreateFolder(root, rel);
        state.expanded.add(rel);
        persistExpanded();
        await refreshAll();
        toast("Папка создана", "success");
    }
}

function isDirPath(path: string): boolean {
    return isDirIn(currentTree(), path);
}

function findNode(node: FileNode, path: string): FileNode | null {
    if (node.path === path) return node;
    for (const c of node.children ?? []) {
        const found = findNode(c, path);
        if (found) return found;
    }
    return null;
}

/** Кнопка «+» в шапке дерева — новый файл в корне проекта. */
export async function newFileAtRoot(): Promise<void> {
    if (!state.root) {
        toast("Сначала откройте папку проекта", "info");
        return;
    }
    await newEntry(state.root, "", true);
}

function persistExpanded(): void {
    const s = state.settings;
    if (!s || !state.root) return;
    s.expanded[state.root] = [...state.expanded];
    saveSettings();
}

/** Разворачивает папки-предки файла. */
export function ensureExpanded(path: string): void {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) {
        state.expanded.add(parts.slice(0, i).join("/"));
    }
    persistExpanded();
}

function highlightActive(): void {
    treeEl.querySelectorAll(".tree-row.active").forEach((x) => x.classList.remove("active"));
    if (!state.current) return;
    const sel = `.tree-row.file[data-path="${state.current.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;
    const row = treeEl.querySelector<HTMLElement>(sel);
    if (row) {
        row.classList.add("active");
        const tr = treeEl.getBoundingClientRect();
        const rr = row.getBoundingClientRect();
        if (rr.top < tr.top + 8 || rr.bottom > tr.bottom - 8) {
            row.scrollIntoView({ block: "nearest" });
        }
    }
}

export function findTreeRow(path: string): HTMLElement | null {
    return treeEl.querySelector<HTMLElement>(
        `.tree-row[data-path="${cssEscape(path)}"]`,
    );
}
