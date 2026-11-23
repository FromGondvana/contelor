package main

import (
	"os"
	"slices"
	"testing"
)

// collectPaths собирает пути всех узлов дерева (файлы и папки, кроме корня).
func collectPaths(n *FileNode) []string {
	var out []string
	var walk func(node *FileNode)
	walk = func(node *FileNode) {
		for _, c := range node.Children {
			out = append(out, c.Path)
			walk(c)
		}
	}
	walk(n)
	return out
}

func buildTestTree(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	writeFile(t, root, "AGENTS.md", "# x")
	writeFile(t, root, "docs/a.md", "a")
	writeFile(t, root, "notes.md", "n")
	writeFile(t, root, "main.go", "package main")
	writeFile(t, root, "assets/logo.png", "png")
	writeFile(t, root, "node_modules/dep.js", "js")
	if err := os.Mkdir(root+"/empty", 0o755); err != nil {
		t.Fatal(err)
	}
	return root
}

// По умолчанию дерево содержит только md-файлы.
func TestBuildTreeMdOnly(t *testing.T) {
	var app App
	root := buildTestTree(t)
	node, err := app.LoadTree(root, "")
	if err != nil {
		t.Fatal(err)
	}
	got := collectPaths(node)
	for _, want := range []string{"AGENTS.md", "docs/a.md", "notes.md"} {
		if !slices.Contains(got, want) {
			t.Errorf("в дереве нет %q: %v", want, got)
		}
	}
	for _, extra := range []string{"main.go", "assets", "assets/logo.png", "node_modules", "empty"} {
		if slices.Contains(got, extra) {
			t.Errorf("лишний узел %q в md-дереве: %v", extra, got)
		}
	}
}

// Опция all — режим «Проводник»: все файлы, skipDirs и пустые папки скрыты.
func TestBuildTreeAll(t *testing.T) {
	var app App
	root := buildTestTree(t)
	node, err := app.LoadTree(root, `{"all":true}`)
	if err != nil {
		t.Fatal(err)
	}
	got := collectPaths(node)
	for _, want := range []string{"AGENTS.md", "docs", "docs/a.md", "notes.md", "main.go", "assets", "assets/logo.png"} {
		if !slices.Contains(got, want) {
			t.Errorf("в дереве «Проводника» нет %q: %v", want, got)
		}
	}
	for _, hidden := range []string{"node_modules", "node_modules/dep.js", "empty"} {
		if slices.Contains(got, hidden) {
			t.Errorf("лишний узел %q: %v", hidden, got)
		}
	}
}

// parseTreeOptions: одна опция all — уже не «пустые опции».
func TestParseTreeOptionsAll(t *testing.T) {
	o := parseTreeOptions(`{"all":true}`)
	if o == nil || !o.All {
		t.Errorf(`{"all":true} не разобран: %+v`, o)
	}
	if parseTreeOptions(`{"all":false}`) != nil {
		t.Error(`{"all":false} без остальных полей — пустые опции`)
	}
}
