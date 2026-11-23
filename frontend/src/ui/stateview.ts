import { go, errMsg } from "../api";
import { state } from "../state";
import type { AgentStateInfo, AgentTaskInfo } from "../types";
import { openFile } from "./viewer";
import { escAttr, escHtml } from "./util";

const panel = document.getElementById("state-panel")!;

/** Загружает и рисует панель «Состояние» из .agent/ текущего проекта. */
export async function refreshStateView(): Promise<void> {
    if (state.sidebarTab !== "state" || !state.root) return;
    let st: AgentStateInfo;
    try {
        st = JSON.parse(await go().AgentState(state.root)) as AgentStateInfo;
    } catch (e) {
        panel.innerHTML = `<div class="st-empty">Не удалось прочитать .agent/: ${escHtml(errMsg(e))}</div>`;
        return;
    }
    if (!st.hasAgent) {
        panel.innerHTML =
            `<div class="st-empty">В проекте нет <code>.agent/</code>` +
            `<div class="st-hint">Структуру создаёт скилл <b>ai-dev-spec-init</b>; панель появится после инициализации.</div></div>`;
        return;
    }

    const waves = st.waves
        .map((w) => {
            const tasks = w.tasks
                .map(
                    (t: AgentTaskInfo) =>
                        `<div class="st-task${t.done ? " done" : ""}" data-task="${escAttr(t.name)}" title="${escAttr(t.note)}">` +
                        `<span class="st-mark">${t.done ? "✓" : "○"}</span>` +
                        `<span class="st-name">${escHtml(t.name)}</span></div>`,
                )
                .join("");
            return (
                `<div class="st-wave">${escHtml(w.title)}</div>` +
                (tasks || `<div class="st-empty">Нет задач с критериями готовности</div>`)
            );
        })
        .join("");

    const list = (items: string[], cls: string): string =>
        items.length
            ? items.map((x) => `<div class="st-li ${cls}">${escHtml(x)}</div>`).join("")
            : `<div class="st-empty">— пусто —</div>`;

    panel.innerHTML =
        (st.planStatus ? `<div class="st-status">${escHtml(st.planStatus)}</div>` : "") +
        (waves || `<div class="st-empty">В plan.md нет волн</div>`) +
        `<div class="st-section">Что дальше</div>` +
        list(st.session.next, "st-next") +
        `<div class="st-section">Открытые вопросы</div>` +
        list(st.session.questions, "st-q") +
        (st.ideas.length
            ? `<div class="st-section">Отложенные идеи</div>` + list(st.ideas, "st-idea")
            : "");

    // клик по задаче/волне — открыть plan.md
    for (const el of panel.querySelectorAll<HTMLElement>(".st-task, .st-wave")) {
        el.addEventListener("click", () => void openFile(".agent/plan.md"));
    }
}

/** Сбрасывает панель (проект закрыт). */
export function resetStateView(): void {
    panel.innerHTML = "";
}
