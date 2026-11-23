import hljs from "highlight.js";
import { escHtml } from "../ui/util";

/** Лимит подсветки файла целиком: больше — текст без hljs (скорость). */
const MAX_HIGHLIGHT_CHARS = 512 * 1024;

/** Расширение (без точки, нижний регистр) → язык highlight.js. */
const EXT_LANG: Record<string, string> = {
    go: "go",
    ts: "typescript", mts: "typescript", cts: "typescript", tsx: "typescript",
    js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
    json: "json", jsonc: "json",
    html: "xml", htm: "xml", xml: "xml", svg: "xml", xsl: "xml",
    css: "css", scss: "scss", less: "less",
    yaml: "yaml", yml: "yaml",
    toml: "ini", ini: "ini", cfg: "ini", conf: "ini", properties: "ini",
    sh: "bash", bash: "bash", zsh: "bash",
    ps1: "powershell", psm1: "powershell", psd1: "powershell",
    bat: "dos", cmd: "dos",
    py: "python", pyi: "python",
    rs: "rust",
    c: "c", h: "c",
    cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp", hh: "cpp",
    java: "java", kt: "kotlin", swift: "swift", cs: "csharp",
    php: "php", rb: "ruby", lua: "lua", pl: "perl",
    sql: "sql",
    diff: "diff", patch: "diff",
    proto: "protobuf", graphql: "graphql", gql: "graphql",
};

/** Имя файла целиком (нижний регистр) → язык highlight.js. */
const NAME_LANG: Record<string, string> = {
    makefile: "makefile",
    gnumakefile: "makefile",
    dockerfile: "dockerfile",
};

/** Язык highlight.js для файла (по имени или расширению) или null. */
export function fileLang(path: string): string | null {
    const name = path.split("/").pop()!.toLowerCase();
    if (NAME_LANG[name]) return NAME_LANG[name];
    const dot = name.lastIndexOf(".");
    if (dot < 0) return null;
    const ext = name.slice(dot + 1);
    // известная карта, затем любой язык hljs, совпадающий с расширением
    return EXT_LANG[ext] ?? (hljs.getLanguage(ext) ? ext : null);
}

/**
 * Готовый HTML не-md файла для ридера: <pre><code> с подсветкой hljs,
 * когда язык известен и файл не слишком велик. Вывод hljs экранирован
 * самим hljs, без языка — escHtml; двоичность отсекается в viewer.ts.
 */
export function renderCodeFile(path: string, content: string): string {
    const lang = fileLang(path);
    let html = escHtml(content);
    if (lang && content.length <= MAX_HIGHLIGHT_CHARS) {
        try {
            html = hljs.highlight(content, { language: lang, ignoreIllegals: true }).value;
        } catch {
            // подсветка не удалась — остаётся экранированный текст
        }
    }
    return `<pre><code class="${lang ? `language-${lang}` : ""}">${html}</code></pre>`;
}
