import { activeTemplate, state } from "../state";
import { HIGHLIGHT_PRESETS, splitWords, type MarkerRule, type PresetDef } from "../types";

/**
 * Подсветка строк в деревьях: файлов и папок.
 * Пресеты — известные имена файлов (AGENTS.md, TODO.md, …),
 * маркеры — подстрока в имени файла или папки (без регистра).
 */
export interface RowHighlight {
    /** CSS-класс строки: "std-hl" | "mark-hl" | "" */
    cls: string;
    /** цвет подсветки (inline --hl-color), "" — без цвета */
    color: string;
}

/** Имя без пути (пути в дереве всегда с «/»). */
function baseName(name: string): string {
    const i = name.lastIndexOf("/");
    return i >= 0 ? name.slice(i + 1) : name;
}

/** Цвет включённого пресета (или ""). Нет записи — дефолт: включён, цвет каталога. */
export function presetColor(id: string): string {
    const p = state.settings?.presets?.[id];
    if (!p) return HIGHLIGHT_PRESETS.find((x) => x.id === id)?.color ?? "";
    return p.enabled ? p.color || "" : "";
}

/** Имена файла пресета: правленые из настроек или дефолтные. */
function presetPatterns(p: PresetDef): string[] {
    const custom = state.settings?.presets?.[p.id]?.patterns;
    return custom?.length ? custom : p.patterns;
}

/** Совпадает ли имя файла с пресетом: точное имя, «.md» можно опускать. */
function presetMatches(p: PresetDef, base: string): boolean {
    for (const raw of presetPatterns(p)) {
        for (const w of splitWords(raw)) {
            const pt = w.toLowerCase();
            if (base === pt || base === `${pt}.md`) return true;
        }
    }
    return false;
}

/**
 * Действующие слова-маркеры: при активном шаблоне фильтра — его маркеры
 * (если заданы), иначе общие из настроек.
 */
export function effectiveMarkers(): MarkerRule[] {
    const tpl = activeTemplate();
    if (tpl?.markers?.length) return tpl.markers;
    return state.settings?.markers ?? [];
}

/** Первое сработавшее правило-маркер для имени файла или папки. */
export function markerFor(name: string): MarkerRule | null {
    const rules = effectiveMarkers();
    if (!rules.length) return null;
    const base = baseName(name).toLowerCase();
    for (const r of rules) {
        const w = r.word.trim().toLowerCase();
        if (w && base.includes(w)) return r;
    }
    return null;
}

/** Подсветка строки дерева по имени (файла или папки). */
export function rowHighlight(name: string, isDir = false): RowHighlight {
    const marker = markerFor(name);
    if (marker) {
        return { cls: "mark-hl", color: marker.color || "" };
    }
    if (!isDir) {
        const base = baseName(name).toLowerCase();
        for (const p of HIGHLIGHT_PRESETS) {
            const color = presetColor(p.id);
            if (color && presetMatches(p, base)) return { cls: "std-hl", color };
        }
    }
    return { cls: "", color: "" };
}
