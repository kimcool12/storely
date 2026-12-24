package storage

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// Disk keeps pictures in a folder that this server publishes at /uploads/.
type Disk struct{ Dir string }

func (Disk) Name() string { return "this server's disk" }

func (d Disk) path(key string) string { return filepath.Join(d.Dir, filepath.FromSlash(key)) }

func (d Disk) Put(_ context.Context, key, _ string, data []byte) (string, error) {
	if err := os.MkdirAll(filepath.Dir(d.path(key)), 0o755); err != nil {
		return "", err
	}
	if err := os.WriteFile(d.path(key), data, 0o644); err != nil {
		return "", err
	}
	return "/uploads/" + key, nil
}

func (Disk) Key(url string) (string, bool) { return strings.CutPrefix(url, "/uploads/") }

func (d Disk) Delete(_ context.Context, key string) error {
	err := os.Remove(d.path(key))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

func (d Disk) DeleteStore(_ context.Context, storeID string) error {
	return os.RemoveAll(filepath.Join(d.Dir, storeID))
}
