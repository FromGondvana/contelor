import { saveSettings, state } from "../state";
import type { ThemeName } from "../types";
import { openSearch } from "./overlays";
import { icons } from "./icons";
import { switchSidebarTab } from "./projects";
import { refreshWorkspaceView } from "./workspace";
import { openSettings } from "./settings";
import { toggleTocPanel } from "./toc";

/** Проводит настройки activity bar и его кнопки (один раз при загрузке). */
export function wireActivitybar(): void {
    const btn = (id: string): HTMLButtonElement =>
        document.getElementById(id) as HTMLButtonElement;

    btn("ab-files").addEventListener("click", () => {
        // как в VS Code: клик по активному виду прячет сайдбар
        const hidden = document.getElementById("app")!.classList.contains("no-sidebar");
        if (hidden || state.sidebarTab !== "files") {
            if (hidden) toggleSidebar();
            switchSidebarTab("files");
        } else {
            toggleSidebar();
        }
    });
    btn("ab-projects").addEventListener("click", () => {
        const hidden = document.getElementById("app")!.classList.contains("no-sidebar");
        if (hidden || state.sidebarTab !== "projects") {
            if (hidden) toggleSidebar();
            switchSidebarTab("projects");
        } else {
            toggleSidebar();
        }
    });
    btn("ab-search").addEventListener("click", openSearch);
    btn("ab-workspace").addEventListener("click", () => {
        switchSidebarTab("workspace");
        void refreshWorkspaceView();
    });
    btn("ab-toc").addEventListener("click", toggleTocPanel);
    btn("ab-settings").addEventListener("click", openSettings);
    btn("ab-theme").addEventListener("click", toggleTheme);

    btn("ab-files").innerHTML = icons.panelLeft;
    btn("ab-projects").innerHTML = icons.pin;
    btn("ab-search").innerHTML = icons.search;
    btn("ab-workspace").innerHTML = icons.layers;
    btn("ab-toc").innerHTML = icons.list;
    btn("ab-settings").innerHTML = icons.gear;
    syncThemeIcon();
}

/** Активные виды activity bar: files/projects + видимость сайдбара. */
export function syncActivityToggles(): void {
    const hidden = document.getElementById("app")!.classList.contains("no-sidebar");
    const files = document.getElementById("ab-files");
    const projects = document.getElementById("ab-projects");
    if (files) {
        const on = !hidden && state.sidebarTab === "files";
        files.classList.toggle("active", on);
        files.setAttribute("aria-pressed", String(on));
    }
    if (projects) {
        const on = !hidden && state.sidebarTab === "projects";
        projects.classList.toggle("active", on);
        projects.setAttribute("aria-pressed", String(on));
    }
}

/** Прячет/показывает сайдбар (запоминается в настройках). */
export function toggleSidebar(): void {
    const s = state.settings!;
    s.sidebarHidden = !s.sidebarHidden;
    document.getElementById("app")!.classList.toggle("no-sidebar", s.sidebarHidden);
    syncActivityToggles();
    saveSettings();
}

function toggleTheme(): void {
    const s = state.settings!;
    s.theme = s.theme === "dark" ? "light" : "dark";
    applyTheme(s.theme);
    saveSettings();
}

/** Применяет тему и обновляет иконку. */
export function applyTheme(theme: ThemeName): void {
    document.documentElement.dataset.theme = theme;
    syncThemeIcon();
}

function syncThemeIcon(): void {
    const btn = document.getElementById("ab-theme");
    if (!btn) return;
    btn.innerHTML = (document.documentElement.dataset.theme ?? "dark") === "dark" ? icons.sun : icons.moon;
}
