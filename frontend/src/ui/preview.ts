import { state } from "../state";
import { renderMarkdown } from "../markdown/render";
import { editorActive } from "../editor/editor";
import { decorateInto } from "./viewer";

const pane = document.getElementById("preview-pane")!;
const article = document.getElementById("preview")!;

let timer: number | undefined;

/** Показ панели превью: включён split-режим И активен редактор. */
export function syncSplitVisibility(): void {
    const on =
        (state.settings?.splitPreview ?? false) && editorActive() && !!state.current;
    pane.classList.toggle("hidden", !on);
}

/** Плановый перерендер превью с дебаунсом (при наборе). */
export function schedulePreview(path: string, content: string): void {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => renderPreview(path, content), 250);
}

/** Перерисовывает превью из текста редактора (тот же рендер, что в ридере). */
export function renderPreview(path: string, content: string): void {
    article.innerHTML = renderMarkdown(content);
    decorateInto(article, path);
}
