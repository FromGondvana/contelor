import { boardFiles, state, toggleBoardPin } from "../state";
import { openFile } from "./viewer";
import { icons } from "./icons";
import { escAttr, escHtml } from "./util";
import { fileName } from "../markdown/links";
import { rowHighlight } from "./highlight";

const panel = document.getElementById("board-panel")!;

/** Рисует вью «Доска» — закреплённые файлы открытого проекта. */
export function renderBoard(): void {
    if (state.sidebarTab !== "board") return;
    if (!state.root) {
        panel.innerHTML = `<div class="st-empty">Сначала откройте папку проекта</div>`;
        return;
    }
    const pins = boardFiles();
    if (!pins.length) {
        panel.innerHTML =
            `<div class="st-section">Доска</div>` +
            `<div class="st-empty">На доске пока ничего нет` +
            `<div class="st-hint">Закрепите файлы через контекстное меню дерева — они всегда будут под рукой.</div></div>`;
        return;
    }
    const rows = pins.map((rel) => {
        const hl = rowHighlight(fileName(rel));
        const missing = !state.fileSetAll.has(rel);
        const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
        return (
            `<div class="tree-row file board-row${missing ? " missing" : ""}${hl.cls ? " " + hl.cls : ""}" ` +
            `data-file="${escAttr(rel)}" title="${escAttr(rel + (missing ? " — файл отсутствует" : ""))}">` +
            `<span class="tree-pin">${icons.pin}</span>` +
            `<span class="tree-name">${escHtml(fileName(rel))}</span>` +
            (dir ? `<span class="board-path" title="${escAttr(dir)}">${escHtml(dir)}</span>` : "") +
            (missing
                ? `<span class="board-missing">нет файла</span>`
                : "") +
            `<button type="button" class="icon-btn board-unpin" data-unpin="${escAttr(rel)}" title="Убрать с доски">${icons.pinOff}</button>` +
            `</div>`
        );
    });
    panel.innerHTML =
        `<div class="st-section">Доска · ${escHtml(state.projectName)} (${pins.length})</div>` +
        rows.join("");
}

panel.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const unpin = target.closest<HTMLElement>(".board-unpin");
    if (unpin) {
        e.stopPropagation();
        toggleBoardPin(unpin.dataset.unpin ?? "");
        renderBoard();
        return;
    }
    const row = target.closest<HTMLElement>(".board-row");
    if (row?.dataset.file) {
        void openFile(row.dataset.file);
    }
});
