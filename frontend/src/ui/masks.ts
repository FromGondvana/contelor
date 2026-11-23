import { errMsg } from "../api";
import { activeMask, activeTemplate, saveSettings, state } from "../state";
import type { FileNode, Mask, SortMode } from "../types";
import { icons } from "./icons";
import { escAttr, escHtml } from "./util";
import { toast } from "./toast";
import { askConfirm } from "./ask";
import { openSettings } from "./settings";

const SORT_LABELS: Record<SortMode, string> = {
    name: "Имя",
    "name-desc": "Имя ↓",
    modified: "Дата",
};

/** Циклическая смена сортировки (кнопка в шапке дерева). */
export async function cycleSort(): Promise<void> {
    if (!state.root) return;
    const order: SortMode[] = ["name", "name-desc", "modified"];
    const s = state.settings!;
    // в «Проводнике» и без маски — правим общую сортировку проекта
    if (state.sidebarTab === "explorer" || !activeMask()) {
        const cur = s.sorts[state.root] ?? "name";
        s.sorts[state.root] = order[(order.indexOf(cur) + 1) % order.length] as SortMode;
        saveSettings();
        await refreshTree();
        updateTreeHeader();
        return;
    }
    // правим активную маску
    const list = s.masks[state.root] ?? [];
    const mask = list.find((x) => x.name === activeMask()!.name);
    if (mask) {
        mask.sort = order[(order.indexOf(mask.sort || "name") + 1) % order.length] as SortMode;
        saveSettings();
        await refreshTree();
        updateTreeHeader();
    }
}

/** Синхронизирует шапку дерева: сортировка + активный режим фильтра. */
export function updateTreeHeader(): void {
    const btnSort = document.getElementById("btn-sort")!;
    const btnMask = document.getElementById("btn-masks")!;
    // в «Проводнике» масок нет — воронка скрыта
    btnMask.style.display = state.sidebarTab === "explorer" ? "none" : "";
    const m = activeMask();
    const tpl = activeTemplate();
    const sortLabel = SORT_LABELS[(currentSortSafe()) as SortMode];
    btnSort.innerHTML = `${icons.sort}<span>${sortLabel}</span>`;
    btnSort.title = `Сортировка: ${sortLabel.toLowerCase()}`;
    const s = state.settings;
    const deflt = !m && !tpl && !!s && !!state.root && !!s.useDefaultFilter[state.root];
    btnMask.innerHTML = tpl
        ? `${icons.funnel}<span>${escHtml(tpl.name)}</span>`
        : m
          ? `${icons.funnel}<span>${escHtml(m.name)}</span>`
          : `${icons.funnel}<span>${deflt ? "Дефолтный" : "Все файлы"}</span>`;
    btnMask.title = tpl
        ? `Фильтр: шаблон «${tpl.name}»`
        : m
          ? `Фильтр: маска «${m.name}»`
          : deflt
            ? "Фильтр: дефолтный (корень + .agent + docs)"
            : "Фильтр файлов";
    btnMask.classList.toggle("active", !!(m || tpl || deflt));
}

/* ================= меню режимов фильтра ================= */

let filterMenuEl: HTMLDivElement | null = null;

/** Выпадающее меню выбора фильтра: все / дефолтный / маска. */
export function openFilterMenu(): void {
    if (filterMenuEl) {
        closeFilterMenu();
        return;
    }
    if (!state.root) {
        toast("Сначала откройте папку проекта", "info");
        return;
    }
    const s = state.settings!;
    const root_ = state.root;
    const m = activeMask();
    const tpl = activeTemplate();
    const isDefault = !m && !tpl && !!s.useDefaultFilter[root_];

    filterMenuEl = document.createElement("div");
    filterMenuEl.className = "ctx-menu filter-menu";
    const items: { id: string; label: string; active?: boolean; sep?: boolean; header?: boolean }[] = [
        { id: "all", label: "Все файлы", active: !m && !isDefault && !tpl },
        { id: "default", label: "Дефолтный · корень + .agent + docs", active: isDefault },
        { id: "", label: "", sep: true },
    ];
    const masksList = s.masks[root_] ?? [];
    if (masksList.length) {
        for (const mask of masksList) {
            items.push({ id: `mask:${mask.name}`, label: mask.name, active: m?.name === mask.name });
        }
        items.push({ id: "", label: "", sep: true });
    }
    const templates = s.templates ?? [];
    if (templates.length) {
        items.push({ id: "hdr-templates", label: "Шаблоны", header: true });
        for (const t of templates) {
            items.push({ id: `tpl:${t.name}`, label: t.name, active: tpl?.name === t.name });
        }
        items.push({ id: "", label: "", sep: true });
    }
    items.push({ id: "setup", label: "Настроить маски…" });
    if (templates.length) items.push({ id: "setup-templates", label: "Настроить шаблоны…" });

    for (const it of items) {
        if (it.sep) {
            const sep = document.createElement("div");
            sep.className = "ctx-sep";
            filterMenuEl!.append(sep);
            continue;
        }
        if (it.header) {
            const hdr = document.createElement("div");
            hdr.className = "ctx-sep-label";
            hdr.textContent = it.label;
            filterMenuEl!.append(hdr);
            continue;
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ctx-item${it.active ? " selected" : ""}`;
        btn.innerHTML = `${icons.funnel}<span>${escHtml(it.label)}</span>`;
        btn.addEventListener("click", () => {
            void pickFilter(it.id);
        });
        filterMenuEl!.append(btn);
    }

    document.getElementById("overlay-root")!.append(filterMenuEl);
    const r = filterMenuEl!.getBoundingClientRect();
    const b = document.getElementById("btn-masks")!.getBoundingClientRect();
    filterMenuEl!.style.left = `${Math.min(b.left, window.innerWidth - r.width - 8)}px`;
    filterMenuEl!.style.top = `${Math.min(b.bottom + 4, window.innerHeight - r.height - 8)}px`;
}

async function pickFilter(id: string): Promise<void> {
    closeFilterMenu();
    const s = state.settings!;
    const root_ = state.root!;
    if (id === "setup") {
        openMasks();
        return;
    }
    if (id === "setup-templates") {
        openSettings();
        return;
    }
    if (id === "all") {
        delete s.activeMask[root_];
        delete s.useDefaultFilter[root_];
        delete s.activeTemplate?.[root_];
    } else if (id === "default") {
        delete s.activeMask[root_];
        s.useDefaultFilter[root_] = true;
        delete s.activeTemplate?.[root_];
    } else if (id.startsWith("mask:")) {
        const name = id.slice(5);
        const mask = (s.masks[root_] ?? []).find((x) => x.name === name);
        if (!mask) return;
        s.activeMask[root_] = name;
        delete s.useDefaultFilter[root_];
        delete s.activeTemplate?.[root_];
    } else if (id.startsWith("tpl:")) {
        const name = id.slice(4);
        if (!(s.templates ?? []).some((t) => t.name === name)) return;
        s.activeTemplate = s.activeTemplate ?? {};
        s.activeTemplate[root_] = name;
        delete s.activeMask[root_];
        delete s.useDefaultFilter[root_];
    }
    saveSettings();
    updateTreeHeader();
    await refreshTree();
}

function closeFilterMenu(): void {
    filterMenuEl?.remove();
    filterMenuEl = null;
}
document.addEventListener("mousedown", (e) => {
    const t = e.target as HTMLElement;
    if (filterMenuEl && !filterMenuEl.contains(t) && !t.closest?.("#btn-masks")) closeFilterMenu();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeFilterMenu();
});

function currentSortSafe(): string {
    const m = activeMask();
    if (m) return m.sort || "name";
    const s = state.settings;
    return (s && state.root ? s.sorts[state.root] : undefined) ?? "name";
}

async function refreshTree(): Promise<void> {
    if (!state.root) return;
    const { refreshAll } = await import("../project");
    await refreshAll();
}

/* ================= оверлей управления масками ================= */

let root: HTMLDivElement | null = null;

/** Открывает оверлей масок. Повторный вызов закрывает. */
export function openMasks(): void {
    if (!state.root) {
        toast("Сначала откройте папку проекта", "info");
        return;
    }
    if (root?.classList.contains("open")) {
        closeMasks();
        return;
    }
    if (!root) build();
    root!.classList.add("open");
    renderList();
}

export function closeMasks(): void {
    root?.classList.remove("open");
}

function build(): void {
    root = document.createElement("div");
    root.className = "overlay";
    root.innerHTML = `
        <div class="palette palette--masks" role="dialog" aria-label="Маски фильтрации">
            <div class="masks-head">
                <span class="masks-title">Маски фильтрации</span>
                <button type="button" class="btn-dialog btn-primary" data-act="new">+ Новая маска</button>
            </div>
            <div class="masks-list"></div>
            <div class="palette-hints">
                <span>Правила: <kbd>docs/**</kbd> путь, <kbd>drafts</kbd> имя на любой глубине, <kbd>*.tmp.md</kbd> маска имени</span>
            </div>
        </div>`;
    document.getElementById("overlay-root")!.append(root);
    root.addEventListener("mousedown", (e) => {
        if (e.target === root) closeMasks();
    });
    root.querySelector('[data-act="new"]')?.addEventListener("click", () => void editMask(null));
}

function masks(): Mask[] {
    if (!state.root) return [];
    return state.settings!.masks[state.root] ?? [];
}

function renderList(): void {
    const list = root!.querySelector(".masks-list")!;
    const all = masks();
    const active = activeMask();
    if (!all.length) {
        list.innerHTML =
            `<div class="pal-empty">Масок пока нет.<br/>Создайте маску — набор правил, какие файлы и папки показывать в дереве.</div>`;
        return;
    }
    list.innerHTML = "";
    for (const m of all) {
        const isActive = active?.name === m.name;
        const rules = [
            ...(m.dirs ?? []).map((d) => `⊕ ${d || "корень"}`),
            ...m.include.map((r) => `+ ${r}`),
            ...m.exclude.map((r) => `− ${r}`),
        ];
        const el = document.createElement("div");
        el.className = `mask-item${isActive ? " active" : ""}`;
        el.innerHTML =
            `<div class="mask-row">` +
            `<span class="mask-name">${icons.funnel}${escHtml(m.name)}</span>` +
            `<span class="mask-sort">${SORT_LABELS[m.sort || "name"]}</span>` +
            `<button type="button" class="icon-btn" data-op="use" title="${isActive ? "Снять маску" : "Применить"}">${isActive ? icons.close : icons.funnel}</button>` +
            `<button type="button" class="icon-btn" data-op="edit" title="Изменить">${icons.pencil}</button>` +
            `<button type="button" class="icon-btn" data-op="del" title="Удалить">${icons.trash}</button>` +
            `</div>` +
            `<div class="mask-rules">${rules.map((r) => `<code>${escHtml(r)}</code>`).join(" ") || "<span class='mask-norules'>без правил</span>"}</div>`;
        el.querySelector('[data-op="use"]')?.addEventListener("click", () => void setActive(m));
        el.querySelector('[data-op="edit"]')?.addEventListener("click", () => void editMask(m));
        el.querySelector('[data-op="del"]')?.addEventListener("click", () => void removeMask(m));
        list.append(el);
    }
}

async function setActive(m: Mask | null): Promise<void> {
    const s = state.settings!;
    const root_ = state.root!;
    if (!m || activeMask()?.name === m.name) {
        delete s.activeMask[root_]; // снять маску
    } else {
        s.activeMask[root_] = m.name;
        delete s.useDefaultFilter[root_];
    }
    delete s.activeTemplate?.[root_]; // маска и шаблон не действуют одновременно
    saveSettings();
    closeMasks();
    updateTreeHeader();
    await refreshTree();
}

async function removeMask(m: Mask): Promise<void> {
    const ok = await askConfirm({
        title: `Удалить маску «${m.name}»?`,
        okLabel: "Удалить",
        danger: true,
    });
    if (!ok || !state.root) return;
    const s = state.settings!;
    s.masks[state.root] = (s.masks[state.root] ?? []).filter((x) => x.name !== m.name);
    if (s.activeMask[state.root] === m.name) delete s.activeMask[state.root];
    saveSettings();
    renderList();
    updateTreeHeader();
    await refreshTree();
}

/** Форма создания/редактирования маски (модально поверх списка). */
async function editMask(m: Mask | null): Promise<void> {
    const isNew = m === null;
    const draft: Mask = m
        ? { ...m, include: [...m.include], exclude: [...m.exclude], dirs: [...(m.dirs ?? [])] }
        : { name: "", dirs: [], include: [], exclude: [], sort: "name" };

    const form = document.createElement("div");
    form.className = "overlay dialog-overlay";
    form.innerHTML =
        `<div class="dialog dialog--mask">` +
        `<div class="dialog-title">${isNew ? "Новая маска" : "Изменить маску"}</div>` +
        `<label class="dialog-label">Название</label>` +
        `<input type="text" class="dialog-input" data-field="name" value="${escAttr(draft.name)}" placeholder="Например: Только документация" spellcheck="false"/>` +
        `<label class="dialog-label">Выбранные каталоги (показывать только их; пусто — все)</label>` +
        `<div class="dialog-dirs" data-field="dirs"></div>` +
        `<label class="dialog-label">Скрывать (исключения, по одному на строку)</label>` +
        `<textarea class="dialog-textarea" data-field="exclude" spellcheck="false" placeholder="drafts&#10;*.tmp.md">${escHtml(draft.exclude.join("\n"))}</textarea>` +
        `<label class="dialog-label">Доп. включения glob (по одному на строку; необязательно)</label>` +
        `<textarea class="dialog-textarea" data-field="include" spellcheck="false" placeholder="README.md&#10;docs/**">${escHtml(draft.include.join("\n"))}</textarea>` +
        `<label class="dialog-label">Сортировка</label>` +
        `<select class="dialog-select" data-field="sort">` +
        Object.entries(SORT_LABELS)
            .map(([k, v]) => `<option value="${k}"${draft.sort === k ? " selected" : ""}>${v}</option>`)
            .join("") +
        `</select>` +
        `<div class="dialog-actions">` +
        `<button class="btn-dialog" data-act="cancel">Отмена</button>` +
        `<button class="btn-dialog btn-primary" data-act="ok">${isNew ? "Создать" : "Сохранить"}</button>` +
        `</div></div>`;
    document.getElementById("overlay-root")!.append(form);
    requestAnimationFrame(() => form.classList.add("open"));

    // список каталогов проекта чекбоксами
    buildDirPicker(form.querySelector('[data-field="dirs"]')!, draft.dirs);

    const closeForm = (): void => {
        form.classList.remove("open");
        window.setTimeout(() => form.remove(), 120);
    };
    form.addEventListener("mousedown", (e) => {
        if (e.target === form) closeForm();
    });

    const save = async (): Promise<void> => {
        const name = (form.querySelector('[data-field="name"]') as HTMLInputElement).value.trim();
        if (!name) {
            toast("Укажите название маски");
            return;
        }
        if (!isNew && name !== m!.name && masks().some((x) => x.name === name)) {
            toast("Маска с таким названием уже есть");
            return;
        }
        const lines = (sel: string): string[] =>
            (form.querySelector(sel) as HTMLTextAreaElement).value
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean);
        const dirs = [...form.querySelectorAll<HTMLInputElement>('.dialog-dirs input:checked')]
            .map((x) => x.value);
        const mask: Mask = {
            name,
            dirs,
            include: lines('[data-field="include"]'),
            exclude: lines('[data-field="exclude"]'),
            sort: (form.querySelector('[data-field="sort"]') as HTMLSelectElement).value as SortMode,
        };
        if (!mask.include.length && !mask.exclude.length && !mask.dirs.length) {
            toast("Добавьте хотя бы одно правило или выберите каталоги");
            return;
        }
        const s = state.settings!;
        const root_ = state.root!;
        if (isNew) {
            s.masks[root_] = [...(s.masks[root_] ?? []), mask];
            s.activeMask[root_] = mask.name; // сразу применяем
            delete s.useDefaultFilter[root_];
        } else {
            const oldName = m!.name;
            s.masks[root_] = (s.masks[root_] ?? []).map((x) => (x.name === oldName ? mask : x));
            if (s.activeMask[root_] === oldName) s.activeMask[root_] = name;
        }
        saveSettings();
        closeForm();
        closeMasks();
        updateTreeHeader();
        try {
            // перечитать дерево с новой маской
            await refreshTree();
        } catch (e) {
            toast(errMsg(e));
        }
    };
    form.querySelector('[data-act="ok"]')?.addEventListener("click", () => void save());
    form.querySelector('[data-act="cancel"]')?.addEventListener("click", closeForm);
}

/* ---------- выбор каталогов чекбоксами ---------- */

interface DirItem {
    path: string;
    name: string;
    depth: number;
}

/** Собирает все папки проекта из дерева. */
function collectDirs(): DirItem[] {
    const out: DirItem[] = [];
    const walk = (n: FileNode, depth: number): void => {
        for (const c of n.children ?? []) {
            if (c.isDir) {
                out.push({ path: c.path, name: c.name, depth });
                walk(c, depth + 1);
            }
        }
    };
    if (state.tree) walk(state.tree, 0);
    return out;
}

/** Чекбоксы «какие каталоги оставить». */
function buildDirPicker(host: HTMLElement, selected: string[]): void {
    const dirs = collectDirs();
    if (!dirs.length) {
        host.innerHTML = `<div class="dirs-empty">В проекте пока нет папок с файлами</div>`;
        return;
    }
    const sel = new Set(selected);
    const rows: string[] = [
        `<label class="dir-check" style="--d:0"><input type="checkbox" value="" ${sel.has("") ? "checked" : ""}/>` +
            `${icons.folder}<span>файлы в корне проекта</span></label>`,
    ];
    for (const d of dirs) {
        rows.push(
            `<label class="dir-check" style="--d:${d.depth + 1}" title="${escAttr(d.path)}">` +
                `<input type="checkbox" value="${escAttr(d.path)}" ${sel.has(d.path) ? "checked" : ""}/>` +
                `${icons.folder}<span>${escHtml(d.name)}</span></label>`,
        );
    }
    host.innerHTML = rows.join("");
}
