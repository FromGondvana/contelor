import { go, errMsg } from "./api";
import {
    explorerOptsJson,
    pushProjectHistory,
    rootName,
    saveSettings,
    state,
    treeOptsJson,
} from "./state";
import { toast } from "./ui/toast";
import { updateTreeHeader } from "./ui/masks";
import { syncTreeModes, syncViewModeButton } from "./ui/explorer";
import { editorActive, exitEditor, syncTopbarActions } from "./editor/editor";
import { renderTree } from "./ui/tree";
import { replaceTabs } from "./ui/tabs";
import { refreshWorkspaceView } from "./ui/workspace";
import { openFile } from "./ui/viewer";
import { hideWelcome, setProjectName, showNoFiles, showWelcome } from "./ui/welcome";
import type { FileNode } from "./types";

/* ================= открывание проекта ================= */

/** Системный диалог выбора папки. Возвращает null при отмене. */
export async function chooseFolder(): Promise<string | null> {
    try {
        const dir = await go().ChooseFolder("Выберите папку проекта");
        return dir || null;
    } catch {
        return null;
    }
}

/** Открывает диалог и затем папку. */
export async function pickAndOpenProject(): Promise<void> {
    const dir = await chooseFolder();
    if (!dir) return;
    const ok = await openProject(dir);
    if (!ok) showWelcome();
}

/** Загружает деревья проекта, восстанавливает состояние, открывает файл.
 *  navigate: переход по истории проектов — запись в неё не пишется. */
export async function openProject(
    root: string,
    openRel?: string,
    opts?: { navigate?: boolean },
): Promise<boolean> {
    // активный редактор закрываем заранее: с сохранением правок, если они
    // есть; отмена в диалоге — остаёмся в текущем проекте
    if (editorActive() && !(await exitEditor({ rerender: false }))) return false;
    let tree: FileNode;
    let treeAll: FileNode;
    try {
        [tree, treeAll] = await Promise.all([
            go().LoadTree(root, treeOptsJson()),
            go().LoadTree(root, explorerOptsJson()),
        ]);
    } catch (e) {
        toast(`Папка недоступна: ${errMsg(e)}`);
        return false;
    }
    if (!opts?.navigate) pushProjectHistory(root);
    state.root = root;
    state.projectName = rootName(root);
    state.tree = tree;
    state.treeAll = treeAll;
    flattenFiles(tree);
    flattenAll(treeAll);
    state.expanded = new Set(["", ...(state.settings?.expanded?.[root] ?? [])]);
    // фокус вида «папки» — по проекту; валидность проверяется при рендере
    state.focusDir = state.settings?.focusDir?.[root] ?? "";
    state.current = null;
    // восстановление сессии: открытые табы проекта (включая не-md)
    replaceTabs(
        (state.settings?.lastTabs?.[root] ?? []).filter((f) => state.fileSetAll.has(f)),
    );
    syncTopbarActions();
    state.history = [];
    state.historyIdx = -1;
    void go()
        .StartWatch(root)
        .catch(() => {});

    const s = state.settings!;
    s.lastProject = root;
    s.recentRoots = [root, ...(s.recentRoots ?? []).filter((r) => r !== root)].slice(0, 8);
    // счётчик открытий — для секции «Частые» во вью «Открыть проект»
    s.projectOpens[root] = (s.projectOpens[root] ?? 0) + 1;
    saveSettings();
    setProjectName(state.projectName);
    updateTreeHeader();
    // режим и вид отображения — по настройкам проекта (тулбар с ними синхронизировать)
    syncTreeModes();
    syncViewModeButton();
    renderTree();
    void refreshWorkspaceView();
    hideWelcome();

    // явный файл из клика открываем всегда — даже если активная маска
    // этого проекта его не показывает (иначе открылся бы «первый попавшийся»)
    const file = openRel ?? firstFile();
    if (file) await openFile(file);
    else showNoFiles();
    return true;
}

/** Назад по истории проектов (Ctrl+Alt+←); недоступная папка откатывает шаг.
 *  Если сессионной истории ещё нет (проекты не переключали), «прошлый»
 *  проект берётся из недавних: стек [прошлый, текущий] — «вперёд»
 *  вернёт обратно. */
export async function projectBack(): Promise<void> {
    if (state.projectHistoryIdx <= 0) {
        const prev = (state.settings?.recentRoots ?? []).find(
            (r) => r !== state.root,
        );
        if (!prev || !state.root) return;
        state.projectHistory = [prev, state.root];
        state.projectHistoryIdx = 1;
    }
    state.projectHistoryIdx--;
    const ok = await openProject(
        state.projectHistory[state.projectHistoryIdx],
        undefined,
        { navigate: true },
    );
    if (!ok) state.projectHistoryIdx++;
}

/** Вперёд по истории проектов (Ctrl+Alt+→). */
export async function projectForward(): Promise<void> {
    if (state.projectHistoryIdx >= state.projectHistory.length - 1) return;
    state.projectHistoryIdx++;
    const ok = await openProject(
        state.projectHistory[state.projectHistoryIdx],
        undefined,
        { navigate: true },
    );
    if (!ok) state.projectHistoryIdx--;
}

/** Плоский список файлов узла + множество путей (для фильтров и проверки наличия). */
export function flatten(node: FileNode): { files: string[]; set: Set<string> } {
    const files: string[] = [];
    const set = new Set<string>();
    const walk = (n: FileNode): void => {
        if (n.isDir) {
            for (const c of n.children ?? []) walk(c);
        } else {
            files.push(n.path);
            set.add(n.path);
        }
    };
    walk(node);
    return { files, set };
}

function flattenFiles(node: FileNode): void {
    const { files, set } = flatten(node);
    state.files = files;
    state.fileSet = set;
}

function flattenAll(node: FileNode): void {
    const { files, set } = flatten(node);
    state.filesAll = files;
    state.fileSetAll = set;
}

export { flattenFiles };

/** Первый файл для открытия: AGENTS.md → README.md → самый верхний. */
export function firstFile(): string | undefined {
    const files = state.files;
    if (!files.length) return undefined;
    const agents = files.find((f) => /^agents?\.md$/i.test(f));
    if (agents) return agents;
    const readme = files.find((f) => /^readme\.md$/i.test(f));
    if (readme) return readme;
    return [...files].sort(
        (a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b),
    )[0];
}

/** Перечитывает оба дерева (md с масками и все файлы) и рисует дерево заново. */
export async function reloadTrees(): Promise<void> {
    if (!state.root) return;
    const [tree, treeAll] = await Promise.all([
        go().LoadTree(state.root, treeOptsJson()),
        go().LoadTree(state.root, explorerOptsJson()),
    ]);
    state.tree = tree;
    state.treeAll = treeAll;
    flattenFiles(tree);
    flattenAll(treeAll);
    renderTree();
}

/** Перечитывает деревья и открытый файл. */
export async function refreshAll(): Promise<void> {
    if (!state.root) return;
    const cur = state.current;
    if (cur && (state.fileSet.has(cur) || state.fileSetAll.has(cur))) {
        await openFile(cur, { push: false, keepScroll: true });
    }
    try {
        await reloadTrees();
    } catch {
        // папка могла пропасть — не критично для F5
    }
}
