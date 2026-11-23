import { go, errMsg } from "../api";
import { state } from "../state";
import type { AgentTaskInfo, WorkspaceInfo } from "../types";
import { openFile } from "./viewer";
import { escAttr, escHtml } from "./util";

const panel = document.getElementById("workspace-panel")!;

/** Загружает и рисует панель «Рабочее пространство» из docs/backlog.md и .agent/archive/ проекта. */
export async function refreshWorkspaceView(): Promise<void> {
    if (state.sidebarTab !== "workspace" || !state.root) return;
    let ws: WorkspaceInfo;
    try {
        ws = JSON.parse(await go().Workspace(state.root)) as WorkspaceInfo;
    } catch (e) {
        panel.innerHTML = `<div class="st-empty">Не удалось прочитать рабочую память: ${escHtml(errMsg(e))}</div>`;
        return;
    }
    if (!ws.hasAgent) {
        panel.innerHTML =
            `<div class="st-empty">В проекте нет рабочей памяти (<code>docs/backlog.md</code>, <code>.agent/</code>)` +
            `<div class="st-hint">Структуру создаёт скилл <b>ai-dev-spec-init</b>; панель появится после инициализации.</div></div>`;
        return;
    }

    const entry = (t: AgentTaskInfo, file: string): string =>
        `<div class="st-task${t.done ? " done" : ""}" data-file="${file}" title="${escAttr(t.note)}">` +
        `<span class="st-mark">${t.done ? "✓" : "○"}</span>` +
        `<span class="st-name">${escHtml(t.name)}</span></div>`;

    const list = (items: string[], file: string, cls: string): string =>
        items.length
            ? items
                  .map((x) => `<div class="st-li ${cls}" data-file="${file}">${escHtml(x)}</div>`)
                  .join("")
            : `<div class="st-empty">— пусто —</div>`;

    const queue = ws.queue.map((q) => entry({ ...q, done: false }, "docs/backlog.md")).join("");

    const groups = ws.archive
        .map(
            (w) =>
                `<div class="st-wave" data-file="${escAttr(w.file)}">${escHtml(w.title)}</div>` +
                (w.tasks.map((t) => entry(t, w.file)).join("") ||
                    `<div class="st-empty">Нет записей</div>`),
        )
        .join("");

    panel.innerHTML =
        `<div class="st-section">Очередь</div>` +
        (queue || `<div class="st-empty">— пусто —</div>`) +
        `<div class="st-section">Вопросы владельцу</div>` +
        list(ws.questions, "docs/backlog.md", "st-q") +
        (ws.deferred.length
            ? `<div class="st-section">Отложенные идеи</div>` +
              list(ws.deferred, "docs/backlog.md", "st-idea")
            : "") +
        (ws.archive.length
            ? `<details class="st-archive"><summary class="st-section">Архив</summary>${groups}</details>`
            : "");

    // клик по записи — открыть соответствующий файл
    for (const el of panel.querySelectorAll<HTMLElement>("[data-file]")) {
        el.addEventListener("click", () => void openFile(el.dataset.file!));
    }
}
