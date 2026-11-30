import { saveSettings, state } from "../state";
import { editorActive, editorDirty, editorPath, exitEditor } from "../editor/editor";
import { fileName } from "../markdown/links";
import { icons } from "./icons";
import { showCtxMenu } from "./ctxmenu";
import { escHtml } from "./util";

const tabsEl = document.getElementById("tabs")!;
const closeSvg = "<svg viewBox=\"0 0 24 24\" width=\"13\" height=\"13\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d='M18 6 6 18'/><path d='m6 6 12 12'/></svg>";

/** Колбэки (назначаются в main.ts во избежание циклических импортов). */
let onOpen: (path: string) => void = () => {};
let onAllClosed: () => void = () => {};

export function setTabOpener(fn: (path: string) => void): void {
    onOpen = fn;
}

export function setTabsEmptied(fn: () => void): void {
    onAllClosed = fn;
}

/** Добавляет таб, если файл ещё не открыт; перерисовывает полосу. */
export function addTab(path: string): void {
    if (!state.openTabs.includes(path)) state.openTabs.push(path);
    persistTabs();
    renderTabs();
}

/** Заменяет список открытых табов (восстановление сессии проекта). */
export function replaceTabs(paths: string[]): void {
    state.openTabs = paths.slice();
    persistTabs();
    renderTabs();
}

/** Запоминает открытые табы проекта в настройках. */
export function persistTabs(): void {
    if (!state.root || !state.settings) return;
    state.settings.lastTabs[state.root] = state.openTabs.slice();
    saveSettings();
}

/** Перерисовывает полосу табов. */
export function renderTabs(): void {
    tabsEl.innerHTML = "";
    const editing = editorPath();
    for (const path of state.openTabs) {
        const tab = document.createElement("div");
        tab.className =
            "tab" +
            (path === state.current ? " active" : "") +
            (path === editing && editorDirty() ? " dirty" : "");
        tab.dataset.path = path;
        tab.title = path;
        tab.innerHTML =
            `<span class="tab-label">${escHtml(fileName(path))}</span>` +
            `<button class="tab-close" title="Закрыть">${closeSvg}</button>`;
        tab.addEventListener("click", (e) => {
            if ((e.target as HTMLElement).closest(".tab-close")) return;
            if (path !== state.current) onOpen(path);
        });
        tab.addEventListener("auxclick", (e) => {
            if ((e as MouseEvent).button === 1) void closeTab(path);
        });
        tab.querySelector(".tab-close")!.addEventListener("click", () => {
            void closeTab(path);
        });
        tabsEl.append(tab);
    }
    document.getElementById("tabbar")!.classList.toggle("empty", !state.openTabs.length);
}

/** Закрывает таб; у активного делает активным соседний. */
export async function closeTab(path: string): Promise<void> {
    const idx = state.openTabs.indexOf(path);
    if (idx < 0) return;
    // активный таб с несохранёнными правками — сначала диалог сохранения
    if (state.current === path && editorActive()) {
        const ok = await exitEditor({ rerender: false });
        if (!ok) return;
    }
    state.openTabs.splice(idx, 1);
    persistTabs();
    if (state.current === path) {
        const next = state.openTabs[Math.min(idx, state.openTabs.length - 1)];
        if (next) onOpen(next);
        else {
            state.current = null;
            onAllClosed();
        }
    }
    renderTabs();
}

/** Циклическое переключение табов (Ctrl+Tab / Ctrl+Shift+Tab). */
export function cycleTab(delta: number): void {
    if (state.openTabs.length < 2) return;
    const idx = state.current ? state.openTabs.indexOf(state.current) : -1;
    const next =
        state.openTabs[(idx + delta + state.openTabs.length) % state.openTabs.length];
    if (next && next !== state.current) onOpen(next);
}

/* ================= контекстное меню вкладок ================= */

tabsEl.addEventListener("contextmenu", (e) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>(".tab");
    if (!tab) return;
    e.preventDefault();
    const path = tab.dataset.path ?? "";
    showCtxMenu(e.clientX, e.clientY, [
        { id: "close-others", icon: icons.close, label: "Закрыть все кроме этой" },
        { id: "close-all", icon: icons.close, label: "Закрыть все вкладки" },
    ], (id) => {
        if (id === "close-all") void closeAllTabs();
        else void closeOtherTabs(path);
    });
});

/** Закрывает все вкладки; несохранённая активная — через диалог сохранения. */
export async function closeAllTabs(): Promise<void> {
    for (const p of [...state.openTabs]) {
        const n = state.openTabs.length;
        await closeTab(p);
        if (state.openTabs.length === n) return; // отмена в диалоге сохранения
    }
}

/** Закрывает все вкладки, кроме указанной; она становится активной. */
export async function closeOtherTabs(path: string): Promise<void> {
    if (!state.openTabs.includes(path)) return;
    for (const p of [...state.openTabs]) {
        if (p !== path) await closeTab(p);
    }
    if (state.current !== path) onOpen(path);
}
