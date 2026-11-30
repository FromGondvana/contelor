import { go, errMsg } from "../api";
import {
    state,
    saveSettings,
    isBoardPinned,
    toggleBoardPin,
    emitTreeRendered,
} from "../state";
import type { FileNode } from "../types";
import { openFile } from "./viewer";
import { renderBoard } from "./board";
import { icons } from "./icons";
import { cssEscape, escAttr, escHtml } from "./util";
import { showCtxMenu, type CtxItem } from "./ctxmenu";
import { askConfirm, askName } from "./ask";
import { toast } from "./toast";
import { refreshAll } from "../project";
import { rowHighlight } from "./highlight";

const treeEl = document.getElementById("tree")!;

/** Дерево активного режима: «Проводник» — все файлы, иначе — md с масками. */
function currentTree(): FileNode | null {
    return state.sidebarTab === "explorer" ? state.treeAll : state.tree;
}

/** Рисует дерево файлов заново. */
export function renderTree(): void {
    const explorer = state.sidebarTab === "explorer";
    const tree = currentTree();
    const files = explorer ? state.filesAll : state.files;
    if (!tree) {
        treeEl.innerHTML = `<div class="tree-empty">${icons.folder}<span>Папка не открыта</span></div>`;
        return;
    }
    if (!files.length) {
        treeEl.innerHTML = `<div class="tree-empty">${icons.file}<span>${
            explorer ? "В этой папке нет файлов" : "В этой папке нет .md файлов"
        }</span></div>`;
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
        const pin = isBoardPinned(n.path);
        rows.push(
            `<div class="tree-row file${pin ? " pinned" : ""}${hl.cls ? " " + hl.cls : ""}" data-path="${escHtml(n.path)}" style="--d:${depth}${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
                `${icons.file}<span class="tree-name">${escHtml(n.name)}</span>` +
                (pin ? `<span class="tree-pin">${icons.pin}</span>` : "") +
                `</div>`,
        );
    }
}

treeEl.addEventListener("click", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".tree-row");
    if (!row) return;
    const path = row.dataset.path ?? "";
    if (row.dataset.dir) {
        if (state.expanded.has(path)) state.expanded.delete(path);
        else state.expanded.add(path);
        persistExpanded();
        renderTree();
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
        if (!/\.markdown?$/i.test(name)) {
            toast("Файл должен иметь расширение .md", "info");
            return;
        }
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
    const tree = currentTree();
    return !!tree && findNode(tree, path)?.isDir === true;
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
