import { saveSettings, state } from "../state";
import type { SidebarTab } from "../types";
import { updateTreeHeader } from "./masks";
import { renderTree } from "./tree";
import { renderBoard } from "./board";
import { renderOpenView } from "./openview";

/** id вью-контейнеров сайдбара по вкладкам. */
const VIEWS: Record<SidebarTab, string> = {
    explorer: "view-files",
    md: "view-files",
    board: "view-board",
    open: "view-open",
    workspace: "view-workspace",
};

/** Переключает вид сайдбара (кнопки activity bar ↔ вью-контейнеры). */
export function switchSidebarTab(tab: SidebarTab): void {
    state.sidebarTab = tab;
    const s = state.settings;
    if (s) {
        s.sidebarTab = tab;
        saveSettings();
    }
    document.getElementById("sidebar")!.dataset.tab = tab;
    // explorer и md делят один контейнер view-files — прятать по принадлежности
    const showTree = tab === "explorer" || tab === "md";
    for (const [t, id] of Object.entries(VIEWS)) {
        const show = id === "view-files" ? showTree : t === tab;
        document.getElementById(id)!.classList.toggle("hidden", !show);
    }
    if (tab === "explorer" || tab === "md") {
        // один контейнер на оба режима — источник данных различается
        renderTree();
        updateTreeHeader();
    } else if (tab === "board") {
        renderBoard();
    } else if (tab === "open") {
        renderOpenView();
    }
}
