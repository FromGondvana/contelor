import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";

import "./styles/vars.css";
import "./styles/layout.css";
import "./styles/ide.css";
import "./styles/tree.css";
import "./styles/sidebar.css";
import "./styles/viewer.css";
import "./styles/editor.css";
import "./styles/overlays.css";
import "./styles/toc.css";
import "./styles/toast.css";

import { errMsg, go, rt } from "./api";
import { loadSettings, saveSettings, state } from "./state";
import { loadVersion } from "./version";
import { toast } from "./ui/toast";
import type { ExplorerMode } from "./types";
import { icons } from "./ui/icons";
import {
    applyTheme,
    syncActivityToggles,
    toggleSidebar,
    wireActivitybar,
} from "./ui/activitybar";
import { renderTree, newFileAtRoot } from "./ui/tree";
import { openFile } from "./ui/viewer";
import { setProjectName, showNoFiles, showWelcome } from "./ui/welcome";
import { closeAllOverlays, openPalette, openSearch } from "./ui/overlays";
import { cycleSort, openFilterMenu } from "./ui/masks";
import { setExplorerMode, syncTreeModes, syncViewModeButton, toggleTreeView } from "./ui/explorer";
import { switchSidebarTab } from "./ui/sidebar";
import { renderOpenView } from "./ui/openview";
import { exportCurrent, setExportIcon } from "./ui/export";
import {
    applyEditorAction,
    editorActive,
    saveEditor,
    setDocListener,
    setExitHook,
    syncEditButton,
    toggleEditor,
} from "./editor/editor";
import { goBack, goForward } from "./ui/history";
import { setNavIcons, wireResizer } from "./ui/layout";
import { toggleTocPanel } from "./ui/toc";
import { buildEditorToolbar } from "./editor/editor";
import { cycleTab, renderTabs, setTabOpener, setTabsEmptied } from "./ui/tabs";
import { schedulePreview, syncSplitVisibility } from "./ui/preview";
import { refreshWorkspaceView } from "./ui/workspace";
import { setVersionLabel, setWordCount } from "./ui/statusbar";
import { openProject, projectBack, projectForward, refreshAll, reloadTrees } from "./project";
import { openProjectMenu } from "./ui/projmenu";
import { renderBoard } from "./ui/board";

async function boot(): Promise<void> {
    // ?mock — dev-заглушка Wails-рантайма для проверки UI в обычном браузере
    if (new URLSearchParams(location.search).has("mock")) {
        await import("./dev/mock");
    }

    state.settings = await loadSettings();
    const s = state.settings;

    applyTheme(s.theme);
    document.documentElement.style.setProperty("--sidebar-w", `${s.sidebarWidth}px`);
    if (s.zoom !== 1) document.body.style.zoom = String(s.zoom);
    if (s.sidebarHidden) document.getElementById("app")!.classList.add("no-sidebar");
    if (s.sidebarTab !== "explorer") switchSidebarTab(s.sidebarTab);
    syncActivityToggles();

    setNavIcons();
    wireActivitybar();
    wireTreeToolbar();
    wireTopbar();
    wireTabbar();
    syncTabbarToggles();
    void loadVersion().then(() => setVersionLabel(state.version));
    wireResizer();
    wireKeyboard();
    wireWatch();
    wireDrop();
    wireOpenRequests();
    buildEditorToolbar();
    setExportIcon();
    renderTree(); // подсказка «Папка не открыта» до выбора проекта

    setTabOpener((p) => void openFile(p));
    setTabsEmptied(() => {
        setProjectName(state.projectName);
        showNoFiles();
        setWordCount("");
    });
    setDocListener((text) => {
        renderTabs();
        setWordCount(text);
        if (state.settings?.splitPreview) schedulePreview(state.current ?? "", text);
    });
    setExitHook((topLine) => {
        // выход из редактора → перерисовать ридер текущего файла на той же позиции
        renderTabs();
        if (state.current) void openFile(state.current, { push: false, scrollLine: topLine });
    });

    // файл из аргументов запуска («открыть с помощью»)
    let startupRoot = "";
    let startupRel = "";
    try {
        const raw = await go().TakeStartupFile();
        if (raw) {
            const d = JSON.parse(raw) as { root: string; rel: string };
            startupRoot = d.root;
            startupRel = d.rel;
        }
    } catch {
        // обычный запуск без файла
    }

    // ?root=... — удобство для проверки в обычном браузере
    const qRoot = new URLSearchParams(location.search).get("root");

    const root = startupRoot || qRoot || s.lastProject;
    const file = startupRel || (root ? (s.lastFiles?.[root] ?? undefined) : undefined);

    if (root) {
        const ok = await openProject(root, file);
        if (!ok) showWelcome();
    } else {
        showWelcome();
    }
}

/* ================= кнопки верхней полосы и таббара ================= */

/** Тулбар над деревом: вид отображения, сортировка, новый файл, фильтр. */
function wireTreeToolbar(): void {
    const btn = (id: string): HTMLButtonElement =>
        document.getElementById(id) as HTMLButtonElement;
    btn("btn-newfile").addEventListener("click", () => void newFileAtRoot());
    btn("btn-sort").addEventListener("click", () => void cycleSort());
    btn("btn-masks").addEventListener("click", openFilterMenu);
    btn("btn-viewmode").addEventListener("click", toggleTreeView);
    btn("btn-sort").innerHTML = `${icons.sort}<span>Имя</span>`;
    btn("btn-masks").innerHTML = `${icons.funnel}<span>Все файлы</span>`;
    btn("btn-viewmode").innerHTML = icons.treeView;
    syncViewModeButton();
}

/** Верхняя полоса: навигация и поиск, правка/сохранение/экспорт,
 *  переключатель режимов проводника. */
function wireTopbar(): void {
    const btn = (id: string): HTMLButtonElement =>
        document.getElementById(id) as HTMLButtonElement;
    btn("btn-back").addEventListener("click", goBack);
    btn("btn-fwd").addEventListener("click", goForward);
    btn("btn-palette").addEventListener("click", openPalette);
    btn("btn-search").addEventListener("click", openSearch);
    btn("btn-edit").addEventListener("click", () => void toggleEdit());
    btn("btn-save").addEventListener("click", () => {
        if (editorActive()) void saveEditor();
    });
    btn("btn-export").addEventListener("click", () => void exportCurrent());
    btn("btn-palette").innerHTML = icons.file;
    btn("btn-search").innerHTML = icons.search;
    btn("btn-save").innerHTML = icons.save;
    for (const b of document.querySelectorAll<HTMLButtonElement>("#mode-switch .tree-mode")) {
        b.addEventListener("click", () =>
            void setExplorerMode(b.dataset.mode as ExplorerMode),
        );
    }
    syncTreeModes();
    syncEditButton();
}

function wireTabbar(): void {
    const btn = (id: string): HTMLButtonElement =>
        document.getElementById(id) as HTMLButtonElement;

    btn("btn-open-folder").addEventListener("click", (e) => {
        openProjectMenu(e.clientX, e.clientY);
    });
    btn("btn-split").addEventListener("click", toggleSplitPreview);
    btn("btn-toc").addEventListener("click", toggleTocPanel);

    btn("btn-split").innerHTML = icons.columns;
    const projectIcon = document.getElementById("project-icon");
    if (projectIcon) projectIcon.innerHTML = icons.folder;
    syncTabbarToggles();
}

/** Активное состояние кнопки split-превью (.on + aria-pressed). */
function syncTabbarToggles(): void {
    const btnSplit = document.getElementById("btn-split");
    if (!btnSplit) return;
    const on = state.settings?.splitPreview ?? false;
    btnSplit.classList.toggle("on", on);
    btnSplit.setAttribute("aria-pressed", String(on));
}

/** Ридер↔редактор с пост-синхронизацией табов и превью. */
async function toggleEdit(): Promise<void> {
    await toggleEditor();
    renderTabs();
    syncSplitVisibility();
}

/** Переключает side-by-side превью (Ctrl+Alt+V). */
function toggleSplitPreview(): void {
    const s = state.settings;
    if (!s) return;
    s.splitPreview = !s.splitPreview;
    saveSettings();
    syncTabbarToggles();
    if (s.splitPreview && !editorActive()) void toggleEdit();
    else syncSplitVisibility();
}

/* ================= клавиатура ================= */

function wireKeyboard(): void {
    document.addEventListener("keydown", (e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (e.ctrlKey && e.key === "Tab") {
            e.preventDefault();
            cycleTab(e.shiftKey ? -1 : 1);
        } else if (mod && e.altKey && e.code === "KeyV") {
            e.preventDefault();
            toggleSplitPreview();
        } else if (mod && e.altKey && e.key === "ArrowLeft") {
            e.preventDefault();
            void projectBack();
        } else if (mod && e.altKey && e.key === "ArrowRight") {
            e.preventDefault();
            void projectForward();
        } else if (mod && !e.shiftKey && e.code === "KeyP") {
            e.preventDefault();
            openPalette();
        } else if (mod && e.shiftKey && e.code === "KeyF") {
            e.preventDefault();
            openSearch();
        } else if (mod && e.code === "KeyE") {
            e.preventDefault();
            void toggleEdit();
        } else if (mod && e.code === "KeyS") {
            e.preventDefault();
            if (editorActive()) void saveEditor();
        } else if (mod && e.code === "KeyI" && editorActive()) {
            e.preventDefault();
            applyEditorAction("italic");
        } else if (mod && e.code === "KeyB") {
            e.preventDefault();
            if (editorActive()) applyEditorAction("bold");
            else toggleSidebar();
        } else if (e.altKey && e.key === "ArrowLeft") {
            e.preventDefault();
            goBack();
        } else if (e.altKey && e.key === "ArrowRight") {
            e.preventDefault();
            goForward();
        } else if (e.key === "F5") {
            e.preventDefault();
            void refreshAll();
        } else if (mod && (e.key === "=" || e.key === "+")) {
            e.preventDefault();
            changeZoom(0.1);
        } else if (mod && e.key === "-") {
            e.preventDefault();
            changeZoom(-0.1);
        } else if (mod && e.key === "0") {
            e.preventDefault();
            resetZoom();
        } else if (e.key === "Escape") {
            closeAllOverlays();
        }
    });
}

function changeZoom(delta: number): void {
    const s = state.settings!;
    s.zoom = Math.min(1.6, Math.max(0.8, Math.round((s.zoom + delta) * 10) / 10));
    document.body.style.zoom = String(s.zoom);
    saveSettings();
}

function resetZoom(): void {
    const s = state.settings!;
    s.zoom = 1;
    document.body.style.zoom = "";
    saveSettings();
}

/* ================= события от Go ================= */

let refreshTimer: number | undefined;

function wireWatch(): void {
    rt()?.EventsOn?.("fs:changed", () => {
        window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => void refreshAfterChange(), 300);
    });
}

async function refreshAfterChange(): Promise<void> {
    if (!state.root) return;
    const cur = state.current;
    try {
        await reloadTrees(); // оба дерева — md с масками и все файлы
    } catch {
        return;
    }
    if (state.sidebarTab === "board") renderBoard();
    if (state.sidebarTab === "open") renderOpenView();
    void refreshWorkspaceView();
    // файл открыт в редакторе — не перечитываем его под руками пользователя,
    // иначе правки будут затёрты (свой WriteFile игнорируется guard'ом выше)
    if (editorActive()) return;
    if (!cur) return;
    if (state.fileSetAll.has(cur)) {
        await openFile(cur, { push: false, keepScroll: true });
    } else {
        toast("Открытый файл был удалён или перемещён", "info");
        state.current = null;
        setProjectName(state.projectName);
        showNoFiles();
    }
}

function wireOpenRequests(): void {
    rt()?.EventsOn?.("open-requested", (data: unknown) => {
        const d = data as { root?: string; rel?: string };
        if (d?.root) void openProject(d.root, d.rel);
    });
}

/** Перетаскивание папки или .md файла в окно. */
function wireDrop(): void {
    const r = rt();
    if (!r?.OnFileDrop) return;
    try {
        r.OnFileDrop((_x: number, _y: number, paths: string[]) => {
            const p = paths?.[0];
            if (p) void handleDroppedPath(p);
        }, true);
    } catch {
        // runtime без поддержки drop
    }
}

async function handleDroppedPath(p: string): Promise<void> {
    try {
        await go().LoadTree(p, ""); // папка?
        await openProject(p);
        return;
    } catch {
        // не папка — пробуем как файл
    }
    if (/\.md$/i.test(p)) {
        const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
        await openProject(p.slice(0, i), p.slice(i + 1));
    } else {
        toast("Поддерживаются только папки и .md файлы", "info");
    }
}

boot().catch((e: unknown) => {
    const el = document.createElement("div");
    el.className = "boot-error";
    el.textContent = `Ошибка запуска: ${errMsg(e)}`;
    document.body.append(el);
});
