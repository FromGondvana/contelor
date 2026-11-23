import { openProject, pickAndOpenProject } from "../project";
import { rootName, state } from "../state";
import { icons } from "./icons";
import { escAttr, escHtml } from "./util";

const panel = document.getElementById("open-panel")!;

/** Рисует вью «Открыть проект»: кнопка открытия, частые и недавние проекты. */
export function renderOpenView(): void {
    const s = state.settings;
    if (!s) return;
    const current = state.root;

    // частые: топ по счётчику открытий (открытых больше одного раза)
    const opens = Object.entries(s.projectOpens ?? {})
        .filter(([, n]) => n > 1)
        .sort((a, b) => b[1] - a[1] || rootName(a[0]).localeCompare(rootName(b[0]), "ru"))
        .slice(0, 5)
        .map(([root]) => root);
    // недавние: всё, что не попало в частые
    const recents = (s.recentRoots ?? []).filter((r) => !opens.includes(r));

    const row = (root: string, badge = ""): string =>
        `<div class="tree-row open-row${root === current ? " current" : ""}" data-root="${escAttr(root)}" title="${escAttr(root)}">` +
        `${icons.folder}<span class="tree-name">${escHtml(rootName(root))}</span>` +
        (badge ? `<span class="open-badge">${escHtml(badge)}</span>` : "") +
        `</div>`;

    const rows: string[] = [
        `<button type="button" class="proj-add" id="btn-open-folder2">${icons.folderOpen}<span>Открыть папку…</span></button>`,
    ];
    if (opens.length) {
        rows.push(`<div class="st-section">Частые</div>`);
        for (const r of opens) rows.push(row(r, "часто"));
    }
    if (recents.length) {
        rows.push(`<div class="st-section">Недавние</div>`);
        for (const r of recents) rows.push(row(r));
    }
    if (!opens.length && !recents.length) {
        rows.push(
            `<div class="st-empty">Здесь появятся недавние и частые проекты` +
                `<div class="st-hint">Откройте папку проекта — Contelor запомнит её.</div></div>`,
        );
    }

    panel.innerHTML = rows.join("");
    panel.querySelector("#btn-open-folder2")?.addEventListener("click", () => {
        void pickAndOpenProject();
    });
    for (const el of panel.querySelectorAll<HTMLElement>(".open-row")) {
        el.addEventListener("click", () => void openProject(el.dataset.root ?? ""));
    }
}
