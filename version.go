package main

// AppVersion — версия приложения: единый источник для заголовка окна,
// экрана приветствия и свойств exe. При релизе меняется только здесь.
const AppVersion = "0.1.0"

// Version возвращает версию приложения во фронтенд.
func (a *App) Version() string {
	return AppVersion
}
