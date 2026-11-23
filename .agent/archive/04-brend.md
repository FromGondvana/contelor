## Волна 4 — Бренд

- [x] **Логотип** — знак «поток контекста» в `scripts/genicon.mjs` →
  `build/appicon.png` 1024×1024 + `build/windows/icon.ico`; замена стоковой
  иконки Wails (ADR-5). (1319bfd)
  Готово, когда: `node scripts/genicon.mjs [--preview]` перегенерирует
  ассеты; знак читается в 24px и 256px; `wails build` зелёный.
