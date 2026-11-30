import { saveSettings, state } from "../state";
import type { SidebarTab, ThemeName } from "../types";
import { openSearch } from "./overlays";
import { icons } from "./icons";
import { switchSidebarTab } from "./sidebar";
import { renderOpenView } from "./openview";
import { refreshWorkspaceView } from "./workspace";
import { openSettings } from "./settings";
import { toggleTocPanel } from "./toc";

/** Кнопки activity bar, представляющие виды сайдбара (порядок = порядок
 *  кнопок в панели; MD-проводник — первый, как основной вид продукта). */
const VIEW_BTNS: { id: string; tab: SidebarTab; icon: string }[] = [
    { id: "ab-md", tab: "md", icon: "file" },
    { id: "ab-explorer", tab: "explorer", icon: "panelLeft" },
    { id: "ab-board", tab: "board", icon: "pin" },
    { id: "ab-open", tab: "open", icon: "folderOpen" },
    { id: "ab-workspace", tab: "workspace", icon: "layers" },
];

/** Проводит настройки activity bar и его кнопки (один раз при загрузке). */
export function wireActivitybar(): void {
    const btn = (id: string): HTMLButtonElement =>
        document.getElementById(id) as HTMLButtonElement;

    for (const { id, tab, icon } of VIEW_BTNS) {
        btn(id).addEventListener("click", () => {
            // как в VS Code: клик по активному виду прячет сайдбар
            const hidden = document.getElementById("app")!.classList.contains("no-sidebar");
            if (hidden || state.sidebarTab !== tab) {
                if (hidden) toggleSidebar();
                switchSidebarTab(tab);
                if (tab === "workspace") void refreshWorkspaceView();
                if (tab === "open") renderOpenView();
            } else {
                toggleSidebar();
            }
            syncActivityToggles();
        });
        btn(id).innerHTML = icons[icon as keyof typeof icons];
    }
    btn("ab-search").addEventListener("click", openSearch);
    btn("ab-toc").addEventListener("click", toggleTocPanel);
    btn("ab-settings").addEventListener("click", openSettings);
    btn("ab-theme").addEventListener("click", toggleTheme);

    btn("ab-search").innerHTML = icons.search;
    btn("ab-toc").innerHTML = icons.list;
    btn("ab-settings").innerHTML = icons.gear;
    syncThemeIcon();
}

/** Активные виды activity bar: вкладка сайдбара + его видимость. */
export function syncActivityToggles(): void {
    const hidden = document.getElementById("app")!.classList.contains("no-sidebar");
    for (const { id, tab } of VIEW_BTNS) {
        const btn = document.getElementById(id);
        if (!btn) continue;
        const on = !hidden && state.sidebarTab === tab;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-pressed", String(on));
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
