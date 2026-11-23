import { saveSettings, state } from "../state";
import { HIGHLIGHT_PRESETS, splitWords, type MarkerRule, type ThemeName } from "../types";
import { applyTheme } from "./activitybar";
import { chooseFolder } from "../project";
import { icons } from "./icons";
import { escAttr, escHtml } from "./util";
import { renderTree } from "./tree";
import { renderProjects, invalidateCatalog } from "./projects";
import { toast } from "./toast";

let root: HTMLDivElement | null = null;

/** Черновик шаблона: правится в настройках, сохраняется по «Готово». */
interface TplDraft {
    name: string;
    /** имя до правки — чтобы перенести activeTemplate при переименовании */
    oldName: string;
    /** допустимые папки; "" — файлы в корне проекта */
    dirs: string[];
    markers: MarkerRule[];
}

let markerDraft: MarkerRule[] = [];
let tplDraft: TplDraft[] = [];
/** тема: применяется сразу (предпросмотр), сохраняется по «Готово» */
let themeDraft: ThemeName = "dark";

/** Открывает настройки. Повторный вызов закрывает. */
export function openSettings(): void {
    if (root) {
        closeSettings();
        return;
    }
    const s = state.settings;
    if (!s) return;

    themeDraft = s.theme;
    markerDraft = (s.markers ?? []).map((m) => ({ ...m }));
    tplDraft = (s.templates ?? []).map((t) => ({
        name: t.name,
        oldName: t.name,
        dirs: [...(t.dirs ?? [])],
        markers: (t.markers ?? []).map((m) => ({ ...m })),
    }));

    root = document.createElement("div");
    root.className = "overlay dialog-overlay";
    root.innerHTML =
        `<div class="dialog dialog--settings" role="dialog" aria-label="Настройки">` +
        `<div class="dialog-title">Настройки</div>` +

        `<div class="settings-section">` +
        `<label class="dialog-label">Внешний вид</label>` +
        `<div class="settings-row">` +
        `<span class="settings-name">Тема</span>` +
        `<select class="dialog-select settings-select" data-field="theme">` +
        `<option value="dark">Тёмная</option>` +
        `<option value="light">Светлая</option>` +
        `</select>` +
        `</div>` +
        `</div>` +

        `<div class="settings-section">` +
        `<label class="dialog-label">Проекты</label>` +
        `<div class="dialog-text">Каталог, внутри которого лежат папки проектов — они показываются во вкладке «Проекты» сайдбара.</div>` +
        `<div class="settings-row">` +
        `<input type="text" class="dialog-input" data-field="projects-dir" readonly ` +
        `value="${escAttr(s.projectsDir ?? "")}" placeholder="папка, внутри которой лежат папки проектов" ` +
        `title="${escAttr(s.projectsDir ?? "")}"/>` +
        `<button type="button" class="btn-dialog" data-act="pick-catalog" title="Выбрать каталог">Обзор…</button>` +
        `<button type="button" class="icon-btn" data-act="clear-catalog" title="Убрать каталог">${icons.close}</button>` +
        `</div>` +
        `</div>` +

        `<div class="settings-section">` +
        `<label class="dialog-label">Подсветка дерева</label>` +

        `<div class="settings-sub">Готовые подсветки</div>` +
        `<div class="dialog-text">Известные имена файлов подсвечиваются автоматически: можно выключить, перекрасить и переписать сами имена (через «/» или запятую; «.md» можно опускать).</div>` +
        `<div class="presets-list" data-field="presets">${renderPresetRows()}</div>` +

        `<div class="settings-sub">Слова-маркеры</div>` +
        `<div class="dialog-text">Файлы и папки, в имени которых встречается слово, подсвечиваются выбранным цветом. Регистр не важен. Слова можно перечислять через «/» или запятую: «todo/fixme, wip» — три маркера одного цвета.</div>` +
        `<div class="markers-list" data-field="markers"></div>` +
        `<button type="button" class="btn-dialog" data-act="add">${icons.plus}<span>Добавить маркер</span></button>` +
        `</div>` +

        `<div class="settings-section">` +
        `<label class="dialog-label">Шаблоны фильтров</label>` +
        `<div class="dialog-text">Набор «допустимые папки + слова-маркеры». Применяется к любому проекту из меню фильтра (воронка в шапке дерева): в дереве остаются только файлы выбранных папок, а слова-маркеры подменяются на маркеры шаблона.</div>` +
        `<div class="tpl-list" data-field="templates"></div>` +
        `<button type="button" class="btn-dialog" data-act="add-tpl">${icons.plus}<span>Добавить шаблон</span></button>` +
        `</div>` +

        `<div class="dialog-actions">` +
        `<button type="button" class="btn-dialog" data-act="cancel">Отмена</button>` +
        `<button type="button" class="btn-dialog btn-primary" data-act="ok">Готово</button>` +
        `</div>` +
        `<div class="dialog-foot">Contelor${state.version ? ` v${escAttr(state.version)}` : ""}</div>` +
        `</div></div>`;
    document.getElementById("overlay-root")!.append(root);
    requestAnimationFrame(() => root!.classList.add("open"));
    document.addEventListener("keydown", onEscKey);

    root.addEventListener("mousedown", (e) => {
        if (e.target === root) closeSettings();
    });
    const themeSel = root.querySelector<HTMLSelectElement>('[data-field="theme"]');
    if (themeSel) {
        themeSel.value = themeDraft;
        themeSel.addEventListener("change", () => {
            themeDraft = themeSel.value as ThemeName;
            applyTheme(themeDraft); // живой предпросмотр
        });
    }
    const dirInput = () =>
        root!.querySelector<HTMLInputElement>('[data-field="projects-dir"]')!;
    root.querySelector('[data-act="pick-catalog"]')?.addEventListener("click", () => {
        void chooseFolder().then((dir) => {
            if (dir) dirInput().value = dir; // применится по «Готово»
        });
    });
    root.querySelector('[data-act="clear-catalog"]')?.addEventListener("click", () => {
        dirInput().value = "";
    });

    // выключенный пресет в списке приглушается сразу
    root.querySelectorAll<HTMLInputElement>('input[data-preset]').forEach((cb) => {
        cb.addEventListener("change", () => {
            cb.closest(".preset-row")?.classList.toggle("off", !cb.checked);
        });
    });

    // добавления (структурные правки — через syncFromDom → renderDrafts)
    root.querySelector('[data-act="add"]')?.addEventListener("click", () => {
        syncFromDom();
        markerDraft.push({ word: "", color: "#e8b93c" });
        renderDrafts();
        focusLastMarker();
    });
    root.querySelector('[data-act="add-tpl"]')?.addEventListener("click", () => {
        syncFromDom();
        tplDraft.push({ name: "", oldName: "", dirs: [""], markers: [] });
        renderDrafts();
    });

    // удаление строк маркеров (общих и внутри шаблонов) — делегировано
    root.addEventListener("click", (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-del]");
        if (!btn) return;
        syncFromDom();
        const card = btn.closest<HTMLElement>(".tpl-card");
        if (card) {
            const ti = Number(card.dataset.tpl);
            const mi = Number(btn.dataset.del);
            tplDraft[ti]?.markers.splice(mi, 1);
        } else {
            markerDraft.splice(Number(btn.dataset.del), 1);
        }
        renderDrafts();
    });
    // добавление маркера в шаблон
    root.addEventListener("click", (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-tpl-add-marker]");
        if (!btn) return;
        syncFromDom();
        const ti = Number(btn.dataset.tplAddMarker);
        tplDraft[ti]?.markers.push({ word: "", color: "#e8b93c" });
        renderDrafts();
    });
    // удаление шаблона целиком
    root.addEventListener("click", (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-tpl-del]");
        if (!btn) return;
        syncFromDom();
        tplDraft.splice(Number(btn.dataset.tplDel), 1);
        renderDrafts();
    });

    root.querySelector('[data-act="cancel"]')?.addEventListener("click", closeSettings);
    root.querySelector('[data-act="ok"]')?.addEventListener("click", () => void apply());

    renderDrafts();
}

export function closeSettings(): void {
    if (!root) return;
    // откат живого предпросмотра темы (после «Готово» s.theme уже новая — no-op)
    applyTheme(state.settings?.theme ?? "dark");
    document.removeEventListener("keydown", onEscKey);
    const el = root;
    root = null; // закрываем ссылку сразу — таймер удалит сам элемент
    el.classList.remove("open");
    window.setTimeout(() => el.remove(), 120);
}

function onEscKey(e: KeyboardEvent): void {
    if (e.key === "Escape") closeSettings();
}

/* ================= рендер черновиков ================= */

/** Перерисовывает списки маркеров и шаблонов из черновиков. */
function renderDrafts(): void {
    if (!root) return;
    const host = root.querySelector('[data-field="markers"]') as HTMLElement | null;
    if (host) host.innerHTML = markerRowsHtml(markerDraft);
    const tplHost = root.querySelector('[data-field="templates"]') as HTMLElement | null;
    if (tplHost) tplHost.innerHTML = tplDraft.map(tplCardHtml).join("");
}

function focusLastMarker(): void {
    const inputs = root!.querySelectorAll<HTMLInputElement>('[data-field="markers"] .marker-row input[type=text]');
    inputs[inputs.length - 1]?.focus();
}

/** Строки пресетов: чекбокс + название + правленые имена + цвет. */
function renderPresetRows(): string {
    const s = state.settings;
    return HIGHLIGHT_PRESETS.map((p) => {
        const st = s?.presets?.[p.id];
        const enabled = st?.enabled ?? true;
        const color = st?.color || p.color;
        const patterns = st?.patterns?.length ? st.patterns : p.patterns;
        return (
            `<div class="preset-row${enabled ? "" : " off"}">` +
            `<label class="settings-check">` +
            `<input type="checkbox" data-preset="${p.id}"${enabled ? " checked" : ""}/>` +
            `<code>${escHtml(p.label)}</code>` +
            `</label>` +
            `<input type="text" class="dialog-input preset-patterns" data-preset-patterns="${p.id}" ` +
            `value="${escAttr(patterns.join(" / "))}" spellcheck="false" ` +
            `title="Имена файлов через «/» или запятую; «.md» можно опускать"/>` +
            `<input type="color" class="settings-color" data-preset-color="${p.id}" value="${escAttr(color)}" title="Цвет подсветки"/>` +
            `</div>`
        );
    }).join("");
}

/** Строки маркеров (в блоке общих или внутри карточки шаблона). */
function markerRowsHtml(draft: MarkerRule[]): string {
    if (!draft.length) {
        return `<div class="settings-empty">Маркеров нет — добавьте, например, «AGENT» или «todo/fixme».</div>`;
    }
    return draft
        .map(
            (m, i) =>
                `<div class="marker-row">` +
                `<input type="text" class="dialog-input" data-idx="${i}" value="${escAttr(m.word)}" placeholder="например AGENT или todo/fixme, wip" spellcheck="false"/>` +
                `<input type="color" class="settings-color" data-idx="${i}" value="${escAttr(m.color)}" title="Цвет"/>` +
                `<button type="button" class="icon-btn" data-del="${i}" title="Удалить">${icons.close}</button>` +
                `</div>`,
        )
        .join("");
}

/** Карточка шаблона фильтра. */
function tplCardHtml(t: TplDraft, i: number): string {
    const dirs = t.dirs.filter((d) => d !== "");
    return (
        `<div class="tpl-card" data-tpl="${i}">` +
        `<div class="tpl-head">` +
        `<input type="text" class="dialog-input tpl-name" value="${escAttr(t.name)}" placeholder="Название шаблона" spellcheck="false"/>` +
        `<button type="button" class="icon-btn" data-tpl-del="${i}" title="Удалить шаблон">${icons.trash}</button>` +
        `</div>` +
        `<label class="tpl-sub">Допустимые папки (путь от корня, по одной на строку; пусто — все)</label>` +
        `<textarea class="dialog-textarea tpl-dirs" rows="3" spellcheck="false" placeholder="docs&#10;.agent">${escHtml(dirs.join("\n"))}</textarea>` +
        `<label class="settings-check tpl-check">` +
        `<input type="checkbox" data-tpl-root="${i}"${t.dirs.includes("") ? " checked" : ""}/>` +
        `<span>файлы в корне проекта</span>` +
        `</label>` +
        `<label class="tpl-sub">Слова-маркеры шаблона (пусто — действуют общие)</label>` +
        `<div class="tpl-markers">${markerRowsHtml(t.markers)}</div>` +
        `<button type="button" class="btn-dialog tpl-add-marker" data-tpl-add-marker="${i}">${icons.plus}<span>Маркер</span></button>` +
        `</div>`
    );
}

/* ================= сбор черновиков из DOM ================= */

/** Считывает DOM обратно в черновики (перед структурными правками и сохранением). */
function syncFromDom(): void {
    if (!root) return;

    // общие маркеры: слово в строке может быть перечислением «a/b, c»
    const mkRows = root.querySelectorAll<HTMLElement>('[data-field="markers"] .marker-row');
    const markers: MarkerRule[] = [];
    mkRows.forEach((row) => {
        const input = row.querySelector('input[type="text"]') as HTMLInputElement;
        const color = (row.querySelector('input[type="color"]') as HTMLInputElement).value;
        for (const word of splitWords(input.value)) markers.push({ word, color });
    });
    markerDraft = markers;

    // шаблоны
    const cards = root.querySelectorAll<HTMLElement>(".tpl-card");
    const tpls: TplDraft[] = [];
    cards.forEach((card) => {
        const i = Number(card.dataset.tpl);
        const old = tplDraft[i] ?? { name: "", oldName: "", dirs: [], markers: [] };
        const name = (card.querySelector(".tpl-name") as HTMLInputElement).value.trim() || old.name;
        const dirs: string[] = [];
        if ((card.querySelector('[data-tpl-root]') as HTMLInputElement)?.checked) dirs.push("");
        for (const line of (card.querySelector(".tpl-dirs") as HTMLTextAreaElement).value.split("\n")) {
            const d = line.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
            if (d) dirs.push(d);
        }
        const markers: MarkerRule[] = [];
        card.querySelectorAll<HTMLElement>(".marker-row").forEach((row) => {
            const input = row.querySelector('input[type="text"]') as HTMLInputElement;
            const color = (row.querySelector('input[type="color"]') as HTMLInputElement).value;
            for (const word of splitWords(input.value)) markers.push({ word, color });
        });
        tpls.push({ name, oldName: old.oldName, dirs, markers });
    });
    tplDraft = tpls;
}

/* ================= применение ================= */

/** Применяет настройки и перерисовывает деревья. */
async function apply(): Promise<void> {
    if (!root) return;
    syncFromDom();
    const s = state.settings!;

    // тема (предпросмотр уже применён — фиксируем в настройках)
    s.theme = themeDraft;

    // шаблоны: валидация
    const names = tplDraft.map((t) => t.name.trim());
    if (names.some((n) => !n)) {
        toast("Укажите название шаблона");
        return;
    }
    if (new Set(names).size !== names.length) {
        toast("Названия шаблонов должны быть уникальными");
        return;
    }
    for (const t of tplDraft) {
        if (!t.dirs.length && !t.markers.length) {
            toast(`В шаблоне «${t.name}» нет ни папок, ни маркеров`);
            return;
        }
    }

    // маркеры и пресеты
    s.markers = markerDraft.filter((m) => m.word);
    const presets: Record<string, { enabled: boolean; color: string; patterns?: string[] }> = {};
    for (const p of HIGHLIGHT_PRESETS) {
        const cb = root.querySelector<HTMLInputElement>(`[data-preset="${p.id}"]`);
        const col = root.querySelector<HTMLInputElement>(`[data-preset-color="${p.id}"]`);
        const pat = root.querySelector<HTMLInputElement>(`[data-preset-patterns="${p.id}"]`);
        const words = splitWords(pat?.value ?? "");
        presets[p.id] = {
            enabled: cb?.checked ?? true,
            color: col?.value || p.color,
            // пустой список = вернуть дефолтные имена пресета
            patterns: words.length ? words : undefined,
        };
    }
    s.presets = presets;

    // шаблоны: сохранение + перенос/снятие активности при переименовании и удалении
    s.templates = tplDraft.map((t) => ({ name: t.name.trim(), dirs: t.dirs, markers: t.markers }));
    const active = s.activeTemplate ?? {};
    for (const t of tplDraft) {
        if (t.oldName && t.oldName !== t.name) {
            for (const key of Object.keys(active)) {
                if (active[key] === t.oldName) active[key] = t.name;
            }
        }
    }
    const live = new Set(s.templates.map((t) => t.name));
    for (const key of Object.keys(active)) {
        if (!live.has(active[key])) delete active[key];
    }
    s.activeTemplate = active;

    const newDir =
        (root.querySelector('[data-field="projects-dir"]') as HTMLInputElement)?.value.trim() ?? "";
    if (newDir !== s.projectsDir) {
        s.projectsDir = newDir;
        invalidateCatalog();
    }
    saveSettings();
    closeSettings();
    renderTree();
    renderProjects();
}
