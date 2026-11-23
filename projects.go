package main

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// ProjectEntry — папка проекта из каталога проектов (JSON для фронтенда).
type ProjectEntry struct {
	Path  string `json:"path"`  // абсолютный путь
	Name  string `json:"name"`  // имя папки
	HasMD bool   `json:"hasMd"` // есть .md прямо внутри
}

// ListProjects возвращает подпапки каталога проектов (для вкладки «Избранные»).
// Скрытые и служебные папки пропускаются; HasMD — есть .md в корне подпапки.
func (a *App) ListProjects(dir string) ([]ProjectEntry, error) {
	if dir == "" {
		return []ProjectEntry{}, nil
	}
	info, err := os.Stat(dir)
	if err != nil {
		return nil, fmt.Errorf("каталог недоступен: %w", err)
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("это не каталог: %s", dir)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, fmt.Errorf("каталог не читается: %w", err)
	}
	list := make([]ProjectEntry, 0, len(entries))
	for _, e := range entries {
		name := e.Name()
		if !e.IsDir() || strings.HasPrefix(name, ".") {
			continue
		}
		if _, skip := skipDirs[lowerName(name)]; skip {
			continue
		}
		path := filepath.Join(dir, name)
		list = append(list, ProjectEntry{Path: path, Name: name, HasMD: dirHasMarkdown(path)})
	}
	sort.Slice(list, func(i, j int) bool {
		return lowerName(list[i].Name) < lowerName(list[j].Name)
	})
	return list, nil
}

// dirHasMarkdown проверяет, лежит ли .md файл прямо в папке.
func dirHasMarkdown(dir string) bool {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return false
	}
	for _, e := range entries {
		if !e.IsDir() && isMarkdown(e.Name()) {
			return true
		}
	}
	return false
}
