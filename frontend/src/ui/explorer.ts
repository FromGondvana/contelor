import { explorerMode, saveSettings, state, treeView } from "../state";
import type { ExplorerMode } from "../types";
import { icons } from "./icons";
import { renderTree } from "./tree";
import { updateTreeHeader } from "./masks";
import { toast } from "./toast";

/**
 * Режимы и вариант отображения проводника. Смена не перечитывает дерево:
 * оба дерева (md с масками и все файлы) уже загружены, режимы «код» и
 * «ассеты» фильтруются на клиенте.
 */

/** Смена режима проводника (полный/md/код/ассеты) — запоминается по проекту. */
export function setExplorerMode(mode: ExplorerMode): void {
    if (!state.root) {
        toast("Сначала откройте папку проекта", "info");
        return;
    }
    if (explorerMode() === mode) return;
    state.settings!.explorerMode[state.root] = mode;
    saveSettings();
    syncTreeModes();
    updateTreeHeader();
    renderTree();
}

/** Переключение варианта отображения дерева: классическое ↔ «папки». */
export function toggleTreeView(): void {
    if (!state.root) {
        toast("Сначала откройте папку проекта", "info");
        return;
    }
    const next = treeView() === "tree" ? "focus" : "tree";
    state.settings!.treeView[state.root] = next;
    saveSettings();
    syncViewModeButton();
    renderTree();
}

/** Подсветка активного режима в полосе режимов. */
export function syncTreeModes(): void {
    const cur = explorerMode();
    for (const b of document.querySelectorAll<HTMLButtonElement>("#tree-modes .tree-mode")) {
        b.classList.toggle("active", b.dataset.mode === cur);
    }
}

/** Иконка и подсказка кнопки варианта отображения (нажата — вид «папки»). */
export function syncViewModeButton(): void {
    const btn = document.getElementById("btn-viewmode");
    if (!btn) return;
    const focus = treeView() === "focus";
    btn.innerHTML = icons.treeView;
    btn.classList.toggle("on", focus);
    btn.setAttribute("aria-pressed", String(focus));
    btn.title = focus
        ? "Вид: «папки» — переключить на дерево"
        : "Вид: дерево — переключить на «папки»";
}
