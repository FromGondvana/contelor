import { openProject, pickAndOpenProject } from "../project";
import { projectLists, rootName, state } from "../state";
import { icons } from "./icons";
import { showCtxMenu, type CtxItem } from "./ctxmenu";

/** Меню быстрого переключения проектов (статусбар): частые, недавние
 *  и «Открыть папку…». Текущий проект в списке не показывается. */
export function openProjectMenu(x: number, y: number): void {
    const { frequent, recents } = projectLists();
    const others = [...frequent, ...recents].filter((r) => r !== state.root);
    const items: CtxItem[] = others
        .slice(0, 9)
        .map((r) => ({ id: r, icon: icons.folder, label: rootName(r) }));
    if (items.length) items.push({ id: "", icon: "", label: "", sep: true });
    items.push({ id: "__open", icon: icons.folderOpen, label: "Открыть папку…" });
    showCtxMenu(x, y, items, (id) => {
        if (id === "__open") void pickAndOpenProject();
        else void openProject(id);
    });
}
