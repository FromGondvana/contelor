import { openProject, pickAndOpenProject } from "../project";
import { rootName, state } from "../state";
import { applyBaseTitle } from "../version";
import { renderTabs } from "./tabs";
import { setWordCount } from "./statusbar";
import { icons, logoSvg } from "./icons";
import { syncTocButton } from "./toc";
import { escAttr, escHtml } from "./util";

const welcomeEl = document.getElementById("welcome")!;

/** Экран приветствия (когда папка не открыта). */
export function showWelcome(): void {
    state.current = null;
    setProjectName(null);
    renderTabs();
    setWordCount("");
    document.getElementById("reader")!.innerHTML = "";
    document.getElementById("toc-panel")?.classList.add("hidden");

    const roots = state.settings?.recentRoots ?? [];
    const recentsHtml = roots.length
        ? `<div class="welcome-recent">` +
          `<div class="welcome-recent-title">Недавние проекты</div>` +
          roots
              .map(
                  (r) =>
                      `<div class="welcome-recent-item" data-path="${escAttr(r)}">` +
                      `${icons.folder}<span>${escHtml(rootName(r))}</span>` +
                      `<span class="recent-path">${escHtml(r)}</span></div>`,
              )
              .join("") +
          `</div>`
        : "";

    welcomeEl.innerHTML =
        `<div class="welcome-card">` +
        logoSvg +
        `<h1>Contelor</h1>` +
        (state.version ? `<div class="welcome-version">v${escHtml(state.version)}</div>` : "") +
        `<p class="welcome-sub">IDE-подобная панель контекста для агентских проектов</p>` +
        `<button id="welcome-open" class="btn-primary">${icons.folder}<span>Открыть папку проекта</span></button>` +
        `<p class="welcome-hint">Можно также перетащить папку или .md файл прямо в окно</p>` +
        recentsHtml +
        `</div>`;

    welcomeEl
        .querySelector("#welcome-open")
        ?.addEventListener("click", () => void pickAndOpenProject());
    welcomeEl.querySelectorAll<HTMLElement>(".welcome-recent-item").forEach((el) => {
        el.addEventListener("click", () => {
            void openProject(el.dataset.path ?? "");
        });
    });

    welcomeEl.classList.remove("hidden");
    applyBaseTitle(); // вернуть в заголовок окна «Contelor v…»
    syncTocButton();
}

/** Прячет приветствие. */
export function hideWelcome(): void {
    welcomeEl.classList.add("hidden");
}

/** Заглушка «в папке нет файлов» (текст зависит от режима сайдбара). */
export function showNoFiles(): void {
    const msg =
        state.sidebarTab === "explorer"
            ? "В этой папке нет файлов"
            : "В этой папке нет .md файлов";
    document.getElementById("reader")!.innerHTML =
        `<div class="reader-empty">${icons.file}<span>${msg}</span></div>`;
    document.getElementById("toc-panel")?.classList.add("hidden");
    renderTabs();
    setWordCount("");
    syncTocButton();
}

/** Обновляет имя проекта в топбаре. */
export function setProjectName(name: string | null): void {
    const el = document.getElementById("project-name");
    if (el) el.textContent = name ?? "Открыть папку…";
}
