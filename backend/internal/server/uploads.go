package server

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"storely/internal/shop"
)

const maxPhoto = 2 << 20

// saveUpload stores the JPEG or PNG in a form field and returns its public path,
// or "" when no file was sent. The web app shrinks photos before sending.
func (s *Server) saveUpload(r *http.Request, field, storeID string) (string, error) {
	file, header, err := r.FormFile(field)
	if errors.Is(err, http.ErrMissingFile) {
		return "", nil
	}
	if err != nil {
		return "", shop.Bad("We couldn’t read that photo.")
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxPhoto+1))
	if err != nil {
		return "", err
	}
	if header.Size > maxPhoto || len(data) > maxPhoto {
		return "", shop.Bad("That photo is too large.")
	}
	ext := map[string]string{"image/jpeg": ".jpg", "image/png": ".png"}[http.DetectContentType(data)]
	if ext == "" {
		return "", shop.Bad("Please choose a photo.")
	}
	name := make([]byte, 16)
	rand.Read(name)
	dir := filepath.Join(s.cfg.UploadDir, storeID)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	name_ := hex.EncodeToString(name) + ext
	if err := os.WriteFile(filepath.Join(dir, name_), data, 0o644); err != nil {
		return "", err
	}
	return "/uploads/" + storeID + "/" + name_, nil
}

func (s *Server) removeUpload(path string) {
	storeID, _, ok := strings.Cut(strings.TrimPrefix(path, "/uploads/"), "/")
	if ok && shop.OwnUpload(storeID, path) && filepath.IsLocal(storeID) {
		os.Remove(filepath.Join(s.cfg.UploadDir, filepath.FromSlash(strings.TrimPrefix(path, "/uploads/"))))
	}
}

func (s *Server) removeStoreUploads(storeID string) {
	if storeID != "" && storeID != "." && filepath.IsLocal(storeID) {
		os.RemoveAll(filepath.Join(s.cfg.UploadDir, storeID))
	}
}

// files serves uploads, without directory listings.
func (s *Server) files() http.Handler {
	files := http.StripPrefix("/uploads/", http.FileServer(http.Dir(s.cfg.UploadDir)))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasSuffix(r.URL.Path, ".jpg") && !strings.HasSuffix(r.URL.Path, ".png") {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		files.ServeHTTP(w, r)
	})
}
