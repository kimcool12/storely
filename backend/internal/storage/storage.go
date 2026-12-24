// Package storage keeps uploaded pictures: Cloudflare R2 when it is configured,
// Cloudinary as the fallback, and this server's disk when neither is.
package storage

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"
)

// Backend is one place pictures can live. A key is "<store>/<32 hex>.<ext>".
type Backend interface {
	Name() string
	Put(ctx context.Context, key, contentType string, data []byte) (url string, err error)
	// Key returns the key behind a URL this backend made.
	Key(url string) (key string, ok bool)
	Delete(ctx context.Context, key string) error
	DeleteStore(ctx context.Context, storeID string) error
}

// Store writes to the first backend that accepts a picture and can remove
// pictures from any of them.
type Store struct {
	backends []Backend
}

var keyRe = regexp.MustCompile(`^[0-9a-zA-Z-]+/[0-9a-f]{32}\.(jpg|png)$`)

var client = &http.Client{Timeout: 10 * time.Second}

// Config holds the settings of every backend; empty ones are skipped.
type Config struct {
	Dir string // local disk, used when no cloud is configured

	R2Account, R2Key, R2Secret, R2Bucket, R2PublicURL string

	CloudinaryCloud, CloudinaryKey, CloudinarySecret string
}

func New(c Config) *Store {
	s := &Store{}
	if c.R2Account != "" && c.R2Key != "" && c.R2Secret != "" && c.R2Bucket != "" && c.R2PublicURL != "" {
		s.backends = append(s.backends, NewR2(c.R2Account, c.R2Key, c.R2Secret, c.R2Bucket, c.R2PublicURL))
	}
	if c.CloudinaryCloud != "" && c.CloudinaryKey != "" && c.CloudinarySecret != "" {
		s.backends = append(s.backends, NewCloudinary(c.CloudinaryCloud, c.CloudinaryKey, c.CloudinarySecret))
	}
	if len(s.backends) == 0 {
		s.backends = append(s.backends, Disk{Dir: c.Dir})
	}
	return s
}

// Names lists the backends in the order they are tried.
func (s *Store) Names() string {
	var names []string
	for _, b := range s.backends {
		names = append(names, b.Name())
	}
	return strings.Join(names, ", then ")
}

// Put saves a JPEG or PNG under a new random name and returns its public URL.
func (s *Store) Put(ctx context.Context, storeID, contentType string, data []byte) (string, error) {
	ext := map[string]string{"image/jpeg": ".jpg", "image/png": ".png"}[contentType]
	if ext == "" {
		return "", errors.New("not a JPEG or PNG")
	}
	name := make([]byte, 16)
	rand.Read(name)
	key := storeID + "/" + hex.EncodeToString(name) + ext
	if !keyRe.MatchString(key) {
		return "", errors.New("bad storage key")
	}
	var failure error
	for _, b := range s.backends {
		url, err := b.Put(ctx, key, contentType, data)
		if err == nil {
			return url, nil
		}
		slog.Warn("picture upload failed", "backend", b.Name(), "err", err)
		failure = err
	}
	return "", failure
}

func (s *Store) find(url string) (Backend, string) {
	for _, b := range s.backends {
		if key, ok := b.Key(url); ok && keyRe.MatchString(key) {
			return b, key
		}
	}
	return nil, ""
}

// Owns reports whether url is a picture saved here for that store.
func (s *Store) Owns(storeID, url string) bool {
	b, key := s.find(url)
	return b != nil && strings.HasPrefix(key, storeID+"/")
}

// Delete removes a picture. It is tidying up, so failures are only logged.
func (s *Store) Delete(ctx context.Context, url string) {
	if b, key := s.find(url); b != nil {
		if err := b.Delete(ctx, key); err != nil {
			slog.Warn("picture not deleted", "backend", b.Name(), "err", err)
		}
	}
}

// DeleteStore removes every picture of a store.
func (s *Store) DeleteStore(ctx context.Context, storeID string) {
	if !keyRe.MatchString(storeID + "/00000000000000000000000000000000.jpg") {
		return
	}
	for _, b := range s.backends {
		if err := b.DeleteStore(ctx, storeID); err != nil {
			slog.Warn("store pictures not deleted", "backend", b.Name(), "err", err)
		}
	}
}
