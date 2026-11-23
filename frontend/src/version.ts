import { go } from "./api";
import { state } from "./state";

/** Тянет версию из Go-биндинга (вызывается один раз при старте). */
export async function loadVersion(): Promise<void> {
    try {
        state.version = (await go().Version()) || "";
    } catch {
        state.version = ""; // обычный браузер без биндингов
    }
}

/** Базовый заголовок окна: «Contelor v1.2.3». */
export function baseTitle(): string {
    return state.version ? `Contelor v${state.version}` : "Contelor";
}

/** Заголовок с открытым файлом: «[• ]имя — Contelor v1.2.3». */
export function fileTitle(name: string, dirty = false): string {
    return `${dirty ? "• " : ""}${name} — ${baseTitle()}`;
}

/** Ставит базовый заголовок окна (безопасно вне Wails-рантайма). */
export function applyBaseTitle(): void {
    try {
        void go()
            .SetWindowTitle(baseTitle())
            .catch(() => {});
    } catch {
        // обычный браузер без биндингов
    }
}
