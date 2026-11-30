import { escHtml } from "./util";

/** Пункт контекстного меню. */
export type CtxItem = {
    id: string;
    icon: string;
    label: string;
    danger?: boolean;
    sep?: boolean;
};

let menuEl: HTMLDivElement | null = null;

/** Общее контекстное меню (дерево, вкладки): показывается в #overlay-root. */
export function showCtxMenu(
    x: number,
    y: number,
    items: CtxItem[],
    onPick: (id: string) => void,
): void {
    closeCtxMenu();
    menuEl = document.createElement("div");
    menuEl.className = "ctx-menu";
    for (const it of items) {
        if (it.sep) {
            const sep = document.createElement("div");
            sep.className = "ctx-sep";
            menuEl.append(sep);
            continue;
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ctx-item${it.danger ? " danger" : ""}`;
        btn.innerHTML = `${it.icon}<span>${escHtml(it.label)}</span>`;
        btn.addEventListener("click", () => {
            closeCtxMenu();
            onPick(it.id);
        });
        menuEl.append(btn);
    }
    document.getElementById("overlay-root")!.append(menuEl);
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = `${Math.min(x, window.innerWidth - r.width - 8)}px`;
    menuEl.style.top = `${Math.min(y, window.innerHeight - r.height - 8)}px`;
}

export function closeCtxMenu(): void {
    menuEl?.remove();
    menuEl = null;
}
document.addEventListener("mousedown", (e) => {
    if (menuEl && !menuEl.contains(e.target as Node)) closeCtxMenu();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCtxMenu();
});
