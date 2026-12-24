package server

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"storely/internal/shop"
)

const maxPhoto = 2 << 20

// saveUpload stores the JPEG or PNG in a form field and returns its public URL,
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
	kind := http.DetectContentType(data)
	if kind != "image/jpeg" && kind != "image/png" {
		return "", shop.Bad("Please choose a photo.")
	}
	return s.pictures.Put(r.Context(), storeID, kind, data)
}

// Removing old pictures happens after the reply, so nobody waits for it.
func (s *Server) removeUpload(url string) {
	s.tidy(func(ctx context.Context) { s.pictures.Delete(ctx, url) })
}

func (s *Server) removeStoreUploads(storeID string) {
	s.tidy(func(ctx context.Context) { s.pictures.DeleteStore(ctx, storeID) })
}

func (s *Server) tidy(f func(context.Context)) {
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		f(ctx)
	}()
}

// files serves pictures kept on this server's disk, without directory listings.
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
