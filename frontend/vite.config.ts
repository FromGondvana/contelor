import { defineConfig } from "vite";

// Wails dev раздаёт ассеты WebView2 с заголовком Host «wails.localhost:34115».
// Начиная с Vite 7 такие запросы по умолчанию отклоняются (server.allowedHosts),
// из-за чего окно десктоп-приложения в режиме `wails dev` оставалось пустым.
export default defineConfig({
    server: {
        allowedHosts: [".localhost"],
    },
});
