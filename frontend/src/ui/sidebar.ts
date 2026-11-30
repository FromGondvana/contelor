import { saveSettings, state } from "../state";
import type { SidebarTab } from "../types";
import { updateTreeHeader } from "./masks";
import { renderTree } from "./tree";
import { syncTreeModes } from "./explorer";
import { renderBoard } from "./board";
import { renderOpenView } from "./openview";

/** id вью-контейнеров сайдбара по вкладкам. */
const VIEWS: Record<SidebarTab, string> = {
    explorer: "view-files",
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
    for (const [t, id] of Object.entries(VIEWS)) {
        document.getElementById(id)!.classList.toggle("hidden", t !== tab);
    }
    if (tab === "explorer") {
        renderTree();
        updateTreeHeader();
        syncTreeModes();
    } else if (tab === "board") {
        renderBoard();
    } else if (tab === "open") {
        renderOpenView();
    }
}
