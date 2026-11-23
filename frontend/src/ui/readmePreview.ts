/** Превью проекта при наведении: первый абзац README/AGENTS. */

export interface ProjectPreview {
    file: string; // какой файл использован
    title: string; // первый заголовок (без #)
    text: string; // первый абзац (очищенный от разметки)
}

const MAX_TEXT = 280;

/** Достаёт первый заголовок и первый абзац из markdown-текста. */
export function firstParagraph(md: string): ProjectPreview {
    const lines = md.replace(/\r\n?/g, "\n").split("\n");

    // пропускаем YAML-frontmatter
    let i = 0;
    if (lines[0]?.trim() === "---") {
        for (i = 1; i < lines.length; i++) {
            if (lines[i]?.trim() === "---") {
                i++;
                break;
            }
        }
    }

    let title = "";
    let text = "";
    const para: string[] = [];

    for (; i < lines.length; i++) {
        const line = lines[i]!.trim();
        if (!line) {
            if (para.length) break; // абзац закончился
            continue;
        }
        if (!para.length) {
            const h = line.match(/^#{1,6}\s+(.*)$/);
            if (h && !title) {
                title = cleanInline(h[1] ?? "");
                continue;
            }
            if (h) break; // второй заголовок до абзаца — берём пусто
            if (/^(---|===|\*\*\*)$/.test(line)) continue;
            if (/^!\[/.test(line)) continue; // картинка-баннер
            if (/^</.test(line)) continue; // html-бейджи
        }
        para.push(line);
        if (para.join(" ").length > MAX_TEXT + 40) break;
    }

    text = cleanInline(para.join(" "));
    if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT).replace(/\s+\S*$/, "") + "…";
    return { file: "", title, text };
}

/** Убирает инлайн-разметку: жирный, курсив, код, ссылки, картинки. */
function cleanInline(s: string): string {
    return s
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__)(.*?)\1/g, "$2")
        .replace(/(\*|_)([^*_]+)\1/g, "$2")
        .replace(/`([^`]*)`/g, "$1")
        .replace(/~~([^~]*)~~/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
}

/** Кандидаты файла-описания в порядке предпочтения. */
export const previewFiles = ["README.md", "AGENTS.md"];
