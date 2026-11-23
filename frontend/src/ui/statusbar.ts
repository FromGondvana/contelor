const wordsEl = document.getElementById("st-words")!;
const versionEl = document.getElementById("st-version")!;

/** Счётчик слов/символов текущего файла в статусбаре. */
export function setWordCount(text: string): void {
    if (!text) {
        wordsEl.textContent = "";
        return;
    }
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    wordsEl.textContent = `${words} сл · ${text.length} симв.`;
}

/** Версия приложения в статусбаре. */
export function setVersionLabel(version: string): void {
    versionEl.textContent = version ? `v${version}` : "";
}
