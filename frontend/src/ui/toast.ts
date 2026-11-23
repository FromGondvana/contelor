import { icons } from "./icons";

export type ToastKind = "error" | "info" | "success";

const TOAST_ICONS: Record<ToastKind, string> = {
    error: icons.alert,
    info: icons.info,
    success: icons.check,
};

export function toast(msg: string, kind: ToastKind = "error"): void {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast toast-${kind}`;
    el.innerHTML = `<span class="toast-ic">${TOAST_ICONS[kind]}</span><span class="toast-msg"></span>`;
    (el.querySelector(".toast-msg") as HTMLElement).textContent = msg;
    root.append(el);
    requestAnimationFrame(() => el.classList.add("show"));
    window.setTimeout(() => {
        el.classList.remove("show");
        window.setTimeout(() => el.remove(), 300);
    }, 4000);
}
