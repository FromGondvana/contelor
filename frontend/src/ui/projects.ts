import { go, errMsg } from "../api";
import { rootName, saveSettings, state, onTreeRender, toggleFavorite } from "../state";
import type { FileNode, ProjectEntry } from "../types";
import { chooseFolder, openProject, pickAndOpenProject } from "../project";
import { openFile } from "./viewer";
import { renderTree } from "./tree";
import { icons } from "./icons";
import { fileName } from "../markdown/links";
import { cssEscape, escAttr, escHtml } from "./util";
import { toast } from "./toast";
import { rowHighlight } from "./highlight";
import { firstParagraph, previewFiles, type ProjectPreview } from "./readmePreview";

const panelEl = document.getElementById("projects-panel")!;

panelEl.innerHTML = `<div class="proj-empty">Загрузка…</div>`;

// перерисовка дерева файлов → синхронная подсветка в панели проектов
onTreeRender(() => highlightCurrent());

/* ================= раскрытость проектов ================= */

const expandedSets = new Map<string, Set<string>>();

function expandedFor(root: string): Set<string> {
    let set = expandedSets.get(root);
    if (!set) {
        const saved = state.settings?.projectsExpanded?.[root] ?? [];
        set = new Set(saved);
        expandedSets.set(root, set);
    }
    return set;
}

function persistExpanded(root: string): void {
    const s = state.settings;
    if (!s) return;
    s.projectsExpanded[root] = [...expandedFor(root)];
    saveSettings();
}

/* ================= загрузка деревьев ================= */

/** Читает дерево закреплённого проекта (кэш в state.projectTrees). */
export async function loadProjectTree(root: string): Promise<FileNode | null> {
    const cached = state.projectTrees.get(root);
    if (cached) return cached;
    try {
        const tree = await go().LoadTree(root, "");
        state.projectTrees.set(root, tree);
        return tree;
    } catch {
        return null;
    }
}

/** Перечитывает все закреплённые деревья и каталог, рисует панель заново. */
export async function refreshProjects(): Promise<void> {
    state.projectTrees.clear();
    catalogEntries = null;
    await ensureProjectTrees();
}

/** Догружает отсутствующие деревья (без перерисовки уже готовых). */
export async function ensureProjectTrees(): Promise<void> {
    const pinned = state.settings?.pinnedProjects ?? [];
    if (catalogEntries === null) void loadCatalog();
    if (!pinned.length) {
        renderProjects();
        return;
    }
    await Promise.all(pinned.map((r) => loadProjectTree(r)));
    renderProjects();
}

/** Сбрасывает кэш дерева проекта (после изменения файлов). */
export function invalidateProjectTree(root: string): void {
    state.projectTrees.delete(root);
}

/* ================= каталог проектов ================= */

let catalogEntries: ProjectEntry[] | null = null; // null — ещё не загружен

async function loadCatalog(): Promise<void> {
    const dir = state.settings?.projectsDir ?? "";
    if (!dir) {
        catalogEntries = [];
        renderProjects();
        return;
    }
    try {
        catalogEntries = await go().ListProjects(dir);
    } catch (e) {
        catalogEntries = [];
        toast(`Каталог проектов недоступен: ${errMsg(e)}`);
    }
    renderProjects();
}

/** Сбрасывает кэш каталога проектов (после изменения настройки) и перечитывает. */
export function invalidateCatalog(): void {
    catalogEntries = null;
    void loadCatalog();
}

/** Выбор каталога с папками проектов (кнопка в панели / настройки). */
export async function chooseCatalog(): Promise<void> {
    const dir = await chooseFolder();
    if (!dir) return;
    const s = state.settings;
    if (!s || s.projectsDir === dir) return;
    s.projectsDir = dir;
    catalogEntries = null;
    saveSettings();
    void loadCatalog();
    toast("Каталог проектов указан", "success");
}

/* ================= превью README при наведении ================= */

const previewCache = new Map<string, ProjectPreview | null>();
let hoverTimer: number | undefined;
let hoverCardEl: HTMLDivElement | null = null;
let hoverRoot = "";
let hoverRow: HTMLElement | null = null;

function schedulePreview(root: string, row: HTMLElement): void {
    cancelPreview();
    hoverRoot = root;
    hoverTimer = window.setTimeout(() => void showPreview(root, row), 500);
}

function cancelPreview(): void {
    window.clearTimeout(hoverTimer);
    hoverCardEl?.remove();
    hoverCardEl = null;
    hoverRoot = "";
}

async function showPreview(root: string, row: HTMLElement): Promise<void> {
    const card = document.createElement("div");
    card.className = "hover-card";
    card.innerHTML =
        `<div class="hover-card-title">${escHtml(rootName(root))}</div>` +
        `<div class="hover-card-path">${escHtml(root)}</div>` +
        `<div class="hover-card-text">…</div>`;
    document.getElementById("overlay-root")!.append(card);
    hoverCardEl = card;
    positionHoverCard(card, row);

    let p = previewCache.get(root);
    if (p === undefined) {
        p = await loadPreview(root);
        previewCache.set(root, p);
        if (hoverRoot !== root) return; // курсор уже ушёл
    }
    if (!hoverCardEl) return;
    fillPreviewCard(card, p);
    positionHoverCard(card, row);
}

async function loadPreview(root: string): Promise<ProjectPreview | null> {
    // точное имя README из кэша дерева (регистр может отличаться)
    const tree = state.projectTrees.get(root);
    const found = previewFiles.find((f) =>
        tree?.children?.some((c) => !c.isDir && c.name.toLowerCase() === f.toLowerCase()),
    );
    for (const f of found ? [found] : previewFiles) {
        try {
            const fc = await go().ReadFile(root, f);
            const p = firstParagraph(fc.content);
            if (p.title || p.text) return p;
        } catch {
            // нет файла — пробуем следующий
        }
    }
    return null;
}

function fillPreviewCard(card: HTMLElement, p: ProjectPreview | null): void {
    const textEl = card.querySelector(".hover-card-text");
    if (!textEl) return;
    if (!p) {
        textEl.innerHTML = `<span class="hover-card-none">README не найден</span>`;
        return;
    }
    textEl.innerHTML =
        (p.title ? `<b>${escHtml(p.title)}</b>` : "") +
        (p.text ? `<span>${escHtml(p.text)}</span>` : "");
}

function positionHoverCard(card: HTMLElement, row: HTMLElement): void {
    const r = row.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    let x = r.right + 8;
    if (x + cr.width > window.innerWidth - 8) {
        x = Math.max(8, r.left - cr.width - 8);
    }
    let y = Math.min(r.top - 4, window.innerHeight - cr.height - 8);
    card.style.left = `${x}px`;
    card.style.top = `${Math.max(8, y)}px`;
}

panelEl.addEventListener("mouseover", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(
        ".proj-head, .proj-recent, .proj-catalog-row",
    );
    if (row === hoverRow) return;
    hoverRow = row;
    cancelPreview();
    const root = row?.dataset.root;
    if (row && root) schedulePreview(root, row);
});

panelEl.addEventListener("mouseout", (e) => {
    if (!hoverRow) return;
    const to = e.relatedTarget as HTMLElement | null;
    if (!to || !hoverRow.contains(to)) {
        hoverRow = null;
        cancelPreview();
    }
});

panelEl.addEventListener("scroll", cancelPreview, { passive: true });

/* ================= рендер ================= */

export function renderProjects(): void {
    const s = state.settings;
    if (!s) return;
    cancelPreview();
    const pinned = s.pinnedProjects ?? [];
    const recents = (s.recentRoots ?? []).filter((r) => !pinned.includes(r));
    const rows: string[] = [];

    rows.push(
        `<button type="button" class="proj-add" id="btn-open-project">${icons.folder}<span>Открыть проект…</span></button>`,
        `<button type="button" class="proj-add" id="btn-pin-folder">${icons.folderPlus}<span>Закрепить папку…</span></button>`,
    );

    /* --- закреплённые проекты (сворачиваемая секция) --- */
    rows.push(sectionHeader("pinned", "Закреплённые проекты", pinned.length ? String(pinned.length) : ""));
    if (!s.favPinnedHidden) {
        if (!pinned.length) {
            rows.push(
                `<div class="proj-empty">Закрепите папки с проектами — их md-файлы будут всегда под рукой.</div>`,
            );
        } else {
            for (const root of pinned) rows.push(projectBlock(root));
        }
    }

    /* --- файлы: избранное со всех проектов --- */
    const favs = favoritesFlat();
    if (favs.length) {
        rows.push(sectionHeader("files", "Файлы", String(favs.length)));
        rows.push(favs.map(favRow).join(""));
    }

    /* --- каталог проектов (ненавязчивый список) --- */
    if (!s.projectsDir) {
        rows.push(
            `<button type="button" class="proj-add proj-add--subtle" id="btn-set-catalog" title="Папка, внутри которой лежат папки проектов">` +
                `${icons.folder}<span>Указать каталог проектов…</span></button>`,
        );
    } else {
        const dirName = rootName(s.projectsDir);
        rows.push(sectionHeader("catalog", `Каталог: ${dirName}`, "", true));
        if (!s.favCatalogHidden) {
            if (catalogEntries === null) {
                rows.push(`<div class="proj-empty">Загрузка…</div>`);
            } else {
                const shown = catalogEntries.filter(
                    (e) =>
                        e.hasMd &&
                        e.path !== state.root &&
                        !pinned.includes(e.path),
                );
                if (!shown.length) {
                    rows.push(`<div class="proj-empty">В каталоге нет других проектов с .md</div>`);
                } else {
                    rows.push(shown.map(catalogRow).join(""));
                }
            }
        }
    }

    /* --- недавние --- */
    if (recents.length) {
        rows.push(sectionHeader("recent", "Недавние", String(recents.length)));
        if (!s.favRecentHidden) {
            for (const root of recents) rows.push(recentRow(root));
        }
    }

    panelEl.innerHTML = rows.join("");
    if (state.sidebarTab === "projects") highlightCurrent();
}

function sectionHeader(sec: string, label: string, count = "", withCog = false): string {
    const s = state.settings!;
    const hidden =
        (sec === "pinned" && s.favPinnedHidden) ||
        (sec === "catalog" && s.favCatalogHidden) ||
        (sec === "recent" && s.favRecentHidden);
    return (
        `<div class="proj-title proj-sec${hidden ? " closed" : ""}" data-sec="${sec}" role="button" tabindex="0" ` +
        `title="${hidden ? "Развернуть секцию" : "Свернуть секцию"}">` +
        `<span class="tree-chev">${icons.chev}</span>` +
        `<span class="proj-sec-label">${escHtml(label)}</span>` +
        (count ? `<span class="proj-sec-count">${escHtml(count)}</span>` : "") +
        (withCog
            ? `<span class="proj-sec-cog" data-op="catalog-settings" role="button" tabindex="0" title="Изменить каталог">${icons.gear}</span>`
            : "") +
        `</div>`
    );
}

function projectBlock(root: string): string {
    const open = expandedFor(root).has("");
    const tree = state.projectTrees.get(root);
    const isCurrent = root === state.root;
    let body = "";
    if (open) {
        if (!tree) {
            body = `<div class="proj-tree"><div class="proj-empty">Дерево недоступно</div></div>`;
        } else {
            const rows: string[] = [];
            // корневой узел дерева повторяет шапку проекта — начинаем с его детей
            for (const c of tree.children ?? []) emitProjectNode(root, c, 0, rows);
            body = `<div class="proj-tree">${
                rows.length ? rows.join("") : `<div class="proj-empty">Нет .md файлов</div>`
            }</div>`;
        }
    }
    return (
        `<div class="proj-project" data-root="${escAttr(root)}">` +
        `<div class="tree-row dir proj-head${open ? " open" : ""}${isCurrent ? " current" : ""}" data-root="${escAttr(root)}" title="${escAttr(root)}">` +
        `<span class="tree-chev">${icons.chev}</span>${icons.folder}` +
        `<span class="tree-name">${escHtml(rootName(root))}</span>` +
        `<button type="button" class="proj-pin-btn" data-op="unpin" title="Открепить">${icons.pinOff}</button>` +
        `</div>${body}</div>`
    );
}

function emitProjectNode(root: string, n: FileNode, depth: number, rows: string[]): void {
    const hl = rowHighlight(n.name, n.isDir);
    if (n.isDir) {
        const open = expandedFor(root).has(n.path);
        rows.push(
            `<div class="tree-row dir${open ? " open" : ""}${hl.cls ? " " + hl.cls : ""}" data-dir="${escAttr(n.path)}" style="--d:${depth}${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
                `<span class="tree-chev">${icons.chev}</span>${icons.folder}` +
                `<span class="tree-name">${escHtml(n.name)}</span></div>`,
        );
        if (open) {
            for (const c of n.children ?? []) emitProjectNode(root, c, depth + 1, rows);
        }
    } else {
        const fav = state.settings?.favorites?.[root]?.includes(n.path) ?? false;
        rows.push(
            `<div class="tree-row file${fav ? " fav" : ""}${hl.cls ? " " + hl.cls : ""}" data-file="${escAttr(n.path)}" style="--d:${depth}${hl.color ? `;--hl-color:${escAttr(hl.color)}` : ""}">` +
                `${icons.file}<span class="tree-name">${escHtml(n.name)}</span>` +
                (fav ? `<span class="tree-fav">${icons.star}</span>` : "") +
                `</div>`,
        );
    }
}

/* ================= избранные файлы ================= */

interface FavItem {
    root: string;
    rel: string;
}

/** Все избранные файлы со всех проектов: закреплённые и текущий проект — первыми. */
function favoritesFlat(): FavItem[] {
    const s = state.settings;
    if (!s) return [];
    const favs = s.favorites ?? {};
    const roots = Object.keys(favs).filter((r) => (favs[r] ?? []).length > 0);
    const pinned = s.pinnedProjects ?? [];
    roots.sort((a, b) => {
        if (a === state.root) return -1;
        if (b === state.root) return 1;
        const pa = pinned.includes(a) ? 0 : 1;
        const pb = pinned.includes(b) ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return rootName(a).localeCompare(rootName(b), "ru");
    });
    const out: FavItem[] = [];
    for (const r of roots) {
        for (const rel of favs[r] ?? []) out.push({ root: r, rel });
    }
    return out;
}

function favRow(it: FavItem): string {
    const hl = rowHighlight(fileName(it.rel));
    return (
        `<div class="tree-row file fav-file${hl.cls ? " " + hl.cls : ""}" ` +
        `data-fav-root="${escAttr(it.root)}" data-file="${escAttr(it.rel)}" ` +
        `title="${escAttr(fileName(it.rel) + " — " + it.root)}">` +
        `<span class="tree-fav">${icons.star}</span>` +
        `<span class="tree-name">${escHtml(fileName(it.rel))}</span>` +
        `<span class="fav-proj" title="${escAttr(it.root)}">${escHtml(rootName(it.root))}</span>` +
        `</div>`
    );
}

/* ================= каталог и недавние: строки ================= */

function catalogRow(e: ProjectEntry): string {
    return (
        `<div class="tree-row proj-catalog-row" data-root="${escAttr(e.path)}" title="${escAttr(e.path)}">` +
        `${icons.folder}<span class="tree-name">${escHtml(e.name)}</span>` +
        `<button type="button" class="proj-pin-btn" data-op="pin" title="Закрепить">${icons.pin}</button>` +
        `</div>`
    );
}

function recentRow(root: string): string {
    return (
        `<div class="tree-row proj-recent" data-root="${escAttr(root)}" title="${escAttr(root)}">` +
        `${icons.folder}<span class="tree-name">${escHtml(rootName(root))}</span>` +
        `<button type="button" class="proj-pin-btn" data-op="pin" title="Закрепить">${icons.pin}</button>` +
        `</div>`
    );
}

/** Подсвечивает открытый проект и файл в панели проектов. */
export function highlightCurrent(): void {
    panelEl.querySelectorAll(".proj-head.current").forEach((x) => x.classList.remove("current"));
    panelEl.querySelectorAll(".tree-row.active").forEach((x) => x.classList.remove("active"));
    if (!state.root || state.sidebarTab !== "projects") return;
    const block = panelEl.querySelector<HTMLElement>(
        `.proj-project[data-root="${cssEscape(state.root)}"]`,
    );
    block?.querySelector(".proj-head")?.classList.add("current");
    if (state.current && block) {
        const row = block.querySelector<HTMLElement>(
            `.tree-row.file[data-file="${cssEscape(state.current)}"]`,
        );
        if (row) {
            row.classList.add("active");
            row.scrollIntoView({ block: "nearest" });
        }
    }
    // подсветка в списке избранных файлов
    if (state.current) {
        panelEl
            .querySelector<HTMLElement>(
                `.fav-file[data-fav-root="${cssEscape(state.root)}"][data-file="${cssEscape(state.current)}"]`,
            )
            ?.classList.add("active");
    }
}

/* ================= вкладки сайдбара ================= */

/** Переключает вкладку сайдбара «Структура» / «Избранные». */
export function switchSidebarTab(tab: "files" | "projects"): void {
    state.sidebarTab = tab;
    const s = state.settings;
    if (s) {
        s.sidebarTab = tab;
        saveSettings();
    }
    document.getElementById("sidebar")!.dataset.tab = tab;
    document.getElementById("tab-files")!.classList.toggle("active", tab === "files");
    document.getElementById("tab-projects")!.classList.toggle("active", tab === "projects");
    document.getElementById("tab-files-body")!.classList.toggle("hidden", tab !== "files");
    document.getElementById("tab-projects-body")!.classList.toggle("hidden", tab !== "projects");
    if (tab === "projects") void ensureProjectTrees();
}

/* ================= действия ================= */

function setSectionHidden(sec: string, hidden: boolean): void {
    const s = state.settings;
    if (!s) return;
    if (sec === "pinned") s.favPinnedHidden = hidden;
    else if (sec === "catalog") s.favCatalogHidden = hidden;
    else if (sec === "recent") s.favRecentHidden = hidden;
    saveSettings();
    renderProjects();
}

panelEl.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;

    const cog = target.closest<HTMLElement>(".proj-sec-cog");
    if (cog) {
        e.stopPropagation();
        void chooseCatalog();
        return;
    }

    const pinBtn = target.closest<HTMLElement>(".proj-pin-btn");
    if (pinBtn) {
        e.stopPropagation();
        const row = pinBtn.closest<HTMLElement>("[data-root]");
        const root = row?.dataset.root ?? "";
        if (!root) return;
        if (pinBtn.dataset.op === "pin") void pinProject(root);
        else void unpinProject(root);
        return;
    }

    if (target.closest("#btn-open-project")) {
        void pickAndOpenProject();
        return;
    }

    if (target.closest("#btn-pin-folder")) {
        void pinViaDialog();
        return;
    }

    if (target.closest("#btn-set-catalog")) {
        void chooseCatalog();
        return;
    }

    const sec = target.closest<HTMLElement>(".proj-sec");
    if (sec?.dataset.sec) {
        const s = state.settings!;
        const cur =
            sec.dataset.sec === "pinned"
                ? s.favPinnedHidden
                : sec.dataset.sec === "catalog"
                  ? s.favCatalogHidden
                  : s.favRecentHidden;
        setSectionHidden(sec.dataset.sec, !cur);
        return;
    }

    // недавние и строки каталога открываются кликом
    const recent = target.closest<HTMLElement>(".proj-recent, .proj-catalog-row");
    if (recent?.dataset.root) {
        void openProject(recent.dataset.root).catch((er) => toast(errMsg(er)));
        return;
    }

    const favFile = target.closest<HTMLElement>(".fav-file");
    if (favFile?.dataset.file) {
        const root = favFile.dataset.favRoot ?? "";
        const rel = favFile.dataset.file ?? "";
        if (!root || !rel) return;
        if (root === state.root && state.fileSet.has(rel)) void openFile(rel);
        else void openProject(root, rel).catch((er) => toast(errMsg(er)));
        return;
    }

    const head = target.closest<HTMLElement>(".proj-head");
    if (head?.dataset.root) {
        const root = head.dataset.root;
        const set = expandedFor(root);
        if (set.has("")) set.delete("");
        else set.add("");
        persistExpanded(root);
        renderProjects();
        return;
    }

    const dirRow = target.closest<HTMLElement>(".tree-row.dir[data-dir]");
    if (dirRow) {
        const root = dirRow.closest<HTMLElement>(".proj-project")?.dataset.root;
        const path = dirRow.dataset.dir ?? "";
        if (!root) return;
        const set = expandedFor(root);
        if (set.has(path)) set.delete(path);
        else set.add(path);
        persistExpanded(root);
        renderProjects();
        return;
    }

    const fileRow = target.closest<HTMLElement>(".tree-row.file[data-file]");
    if (fileRow) {
        const root = fileRow.closest<HTMLElement>(".proj-project")?.dataset.root;
        const path = fileRow.dataset.file ?? "";
        if (!root) return;
        if (root === state.root && state.fileSet.has(path)) {
            void openFile(path);
        } else {
            void openProject(root, path).catch((er) => toast(errMsg(er)));
        }
    }
});

/* ================= контекстное меню проекта ================= */

let menuEl: HTMLDivElement | null = null;

panelEl.addEventListener("contextmenu", (e) => {
    const favFile = (e.target as HTMLElement).closest<HTMLElement>(".fav-file");
    const head = (e.target as HTMLElement).closest<HTMLElement>(".proj-head");
    const recent = (e.target as HTMLElement).closest<HTMLElement>(".proj-recent, .proj-catalog-row");
    if (favFile?.dataset.favRoot && favFile.dataset.file) {
        e.preventDefault();
        showFavMenu(e.clientX, e.clientY, favFile.dataset.favRoot, favFile.dataset.file);
        return;
    }
    if (!head && !recent) return;
    e.preventDefault();
    const root = (head ?? recent)!.dataset.root ?? "";
    const pinned = !!head;
    showProjMenu(e.clientX, e.clientY, root, pinned);
});

function showFavMenu(x: number, y: number, root: string, rel: string): void {
    closeMenu();
    menuEl = document.createElement("div");
    menuEl.className = "ctx-menu";
    const items = [
        { id: "open", icon: icons.file, label: "Открыть" },
        { id: "unfav", icon: icons.star, label: "Убрать из избранного" },
    ];
    for (const it of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ctx-item";
        btn.innerHTML = `${it.icon}<span>${escHtml(it.label)}</span>`;
        btn.addEventListener("click", () => {
            closeMenu();
            if (it.id === "open") {
                if (root === state.root && state.fileSet.has(rel)) void openFile(rel);
                else void openProject(root, rel).catch((er) => toast(errMsg(er)));
            } else {
                toggleFavorite(rel, root);
                renderProjects();
                renderTreeSafe();
            }
        });
        menuEl.append(btn);
    }
    document.getElementById("overlay-root")!.append(menuEl);
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = `${Math.min(x, window.innerWidth - r.width - 8)}px`;
    menuEl.style.top = `${Math.min(y, window.innerHeight - r.height - 8)}px`;
}

function renderTreeSafe(): void {
    renderTree();
}

function showProjMenu(x: number, y: number, root: string, pinned: boolean): void {
    closeMenu();
    menuEl = document.createElement("div");
    menuEl.className = "ctx-menu";
    const items: { id: string; icon: string; label: string; danger?: boolean }[] = [
        { id: "open", icon: icons.folder, label: "Открыть проект" },
        pinned
            ? { id: "unpin", icon: icons.pinOff, label: "Открепить" }
            : { id: "pin", icon: icons.pin, label: "Закрепить" },
    ];
    for (const it of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ctx-item${it.danger ? " danger" : ""}`;
        btn.innerHTML = `${it.icon}<span>${escHtml(it.label)}</span>`;
        btn.addEventListener("click", () => {
            closeMenu();
            if (it.id === "open") void openProject(root).catch((er) => toast(errMsg(er)));
            else if (it.id === "pin") void pinProject(root);
            else void unpinProject(root);
        });
        menuEl.append(btn);
    }
    document.getElementById("overlay-root")!.append(menuEl);
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = `${Math.min(x, window.innerWidth - r.width - 8)}px`;
    menuEl.style.top = `${Math.min(y, window.innerHeight - r.height - 8)}px`;
}

function closeMenu(): void {
    menuEl?.remove();
    menuEl = null;
}
document.addEventListener("mousedown", (e) => {
    if (menuEl && !menuEl.contains(e.target as Node)) closeMenu();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
});

/* ================= закрепление ================= */

/** Закрепляет папку проекта (из недавних, каталога или контекстного меню). */
export async function pinProject(root: string): Promise<void> {
    const s = state.settings;
    if (!s || !root) return;
    if (s.pinnedProjects.includes(root)) return;
    s.pinnedProjects.push(root);
    saveSettings();
    await loadProjectTree(root);
    renderProjects();
    toast("Проект закреплён", "success");
}

async function unpinProject(root: string): Promise<void> {
    const s = state.settings;
    if (!s) return;
    s.pinnedProjects = s.pinnedProjects.filter((r) => r !== root);
    expandedSets.delete(root);
    saveSettings();
    renderProjects();
}

/** Выбор папки через системный диалог и закрепление. */
export async function pinViaDialog(): Promise<void> {
    const dir = await chooseFolder();
    if (!dir) return;
    const s = state.settings;
    if (s?.pinnedProjects.includes(dir)) {
        toast("Эта папка уже закреплена", "info");
        return;
    }
    await pinProject(dir);
}
