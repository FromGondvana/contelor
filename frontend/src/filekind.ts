import type { ExplorerMode, FileNode } from "./types";

/** Класс файла: md-документ, код, ассет (медиа/шрифты), прочее. */
export type FileKind = "md" | "code" | "asset" | "other";

const MD_EXT = new Set(["md", "markdown"]);

/** Код и конфиги: расширение → класс «код». */
const CODE_EXT = new Set([
    "go", "ts", "mts", "cts", "tsx", "js", "mjs", "cjs", "jsx",
    "py", "pyi", "pyw", "rb", "rs", "java", "kt", "kts", "swift", "cs",
    "c", "h", "cpp", "cc", "cxx", "hpp", "hh", "php", "lua", "pl", "pm",
    "r", "dart", "scala", "groovy", "zig", "nim", "ex", "exs", "hs",
    "clj", "cljs", "vue", "svelte", "astro",
    "html", "htm", "xml", "xsl", "css", "scss", "sass", "less", "styl",
    "graphql", "gql", "proto", "sql",
    "json", "jsonc", "json5", "yaml", "yml", "toml", "ini", "cfg", "conf",
    "properties", "env",
    "sh", "bash", "zsh", "fish", "ps1", "psm1", "psd1", "bat", "cmd",
    "mk", "cmake", "diff", "patch",
]);

/** Имя файла целиком (нижний регистр) → класс «код» (файлы без расширения). */
const CODE_NAME = new Set([
    "makefile", "gnumakefile", "dockerfile", "justfile", "rakefile",
    "gemfile", "procfile", ".gitignore", ".gitattributes", ".editorconfig",
    ".env", ".npmrc", ".nvmrc",
]);

/** Ассеты: изображения, аудио/видео, шрифты, pdf. */
const ASSET_EXT = new Set([
    "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif",
    "tiff", "heic",
    "mp3", "wav", "ogg", "flac", "m4a", "aac",
    "mp4", "webm", "mov", "avi", "mkv",
    "woff", "woff2", "ttf", "otf", "eot",
    "pdf",
]);

/** Класс файла по имени (расширение или точное имя без расширения). */
export function fileKind(name: string): FileKind {
    const lower = name.toLowerCase();
    if (CODE_NAME.has(lower)) return "code";
    const dot = lower.lastIndexOf(".");
    // dot > 0: «.gitignore» разобран по CODE_NAME, а не как расширение
    const ext = dot > 0 ? lower.slice(dot + 1) : "";
    if (MD_EXT.has(ext)) return "md";
    if (CODE_EXT.has(ext)) return "code";
    if (ASSET_EXT.has(ext)) return "asset";
    return "other";
}

/**
 * Копия дерева без файлов не заданных классов; папки, в которых не
 * осталось подходящих файлов, отсекаются. Узлы не мутируются.
 */
export function filterTreeByKinds(
    node: FileNode,
    kinds: ReadonlySet<FileKind>,
): FileNode | null {
    if (!node.isDir) return kinds.has(fileKind(node.name)) ? node : null;
    const children: FileNode[] = [];
    for (const c of node.children ?? []) {
        const f = filterTreeByKinds(c, kinds);
        if (f) children.push(f);
    }
    if (!children.length) return null;
    return { ...node, children };
}

const KINDS_BY_MODE: Record<"code" | "assets", ReadonlySet<FileKind>> = {
    code: new Set<FileKind>(["code"]),
    assets: new Set<FileKind>(["asset"]),
};

/**
 * Дерево режима проводника: «full» — как есть, «code»/«assets» —
 * клиентский фильтр по классу файлов, «gamedb» — только содержимое
 * папок базы данных. Для «md» не применяется — там дерево с масками
 * загружается с бэкенда.
 */
export function filterTreeByMode(node: FileNode, mode: ExplorerMode): FileNode | null {
    if (mode === "full") return node;
    if (mode === "gamedb") return filterTreeByDbDirs(node);
    const kinds = KINDS_BY_MODE[mode as "code" | "assets"];
    return kinds ? filterTreeByKinds(node, kinds) : null;
}

/** Типовые имена папок базы данных (сверяются в нижнем регистре). */
const GAME_DB_DIRS = new Set(["database", "databases", "db", "data", "gamedata"]);

/**
 * Копия дерева: папки с типовыми именами БД — целиком с содержимым;
 * остальные папки остаются, только если внутри глубже есть подходящие.
 * Узлы не мутируются.
 */
function filterTreeByDbDirs(node: FileNode, inDb = false): FileNode | null {
    if (inDb) return { ...node, children: node.children }; // внутри папки БД — всё
    if (!node.isDir) return null;
    const isDb = GAME_DB_DIRS.has(node.name.toLowerCase());
    if (isDb) return { ...node, children: node.children };
    const children: FileNode[] = [];
    for (const c of node.children ?? []) {
        const f = filterTreeByDbDirs(c, false);
        if (f) children.push(f);
    }
    return children.length ? { ...node, children } : null;
}

/** Есть ли в дереве хоть одна папка с типовым именем БД. */
export function hasDbDirs(node: FileNode): boolean {
    if (!node.isDir) return false;
    if (GAME_DB_DIRS.has(node.name.toLowerCase())) return true;
    for (const c of node.children ?? []) {
        if (hasDbDirs(c)) return true;
    }
    return false;
}
