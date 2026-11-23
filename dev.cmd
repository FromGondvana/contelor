@echo off
rem Запуск десктоп-приложения в режиме разработки.
rem Wails v2.17 отклоняет запросы WebView2 с Host «wails.localhost»,
rem поэтому доверяем этому хосту явно (иначе окно остаётся пустым).
set WAILS_DEV_ALLOWED_HOSTS=wails.localhost,localhost
wails dev
