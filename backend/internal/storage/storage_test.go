package storage

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// The worked example from Amazon's Signature Version 4 documentation.
func TestSignV4MatchesAmazonExample(t *testing.T) {
	req, _ := http.NewRequest("GET", "https://examplebucket.s3.amazonaws.com/test.txt", nil)
	req.Header.Set("Range", "bytes=0-9")
	signV4(req, nil, "AKIAIOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "us-east-1",
		time.Date(2013, 5, 24, 0, 0, 0, 0, time.UTC))
	got := req.Header.Get("Authorization")
	want := "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"
	if !strings.HasSuffix(got, want) {
		t.Fatal(got)
	}
}

func TestCloudinaryTakesOverWhenR2Fails(t *testing.T) {
	broken := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer broken.Close()
	var uploaded string
	cloud := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		uploaded = r.URL.Path + string(body)
	}))
	defer cloud.Close()

	r2 := NewR2("acct", "k", "s", "bucket", "https://img.example.com")
	r2.Endpoint = broken.URL
	cld := NewCloudinary("demo", "k", "s")
	cld.API = cloud.URL
	s := &Store{backends: []Backend{r2, cld}}

	url, err := s.Put(context.Background(), "store-1", "image/jpeg", []byte("picture"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(url, "https://res.cloudinary.com/demo/image/upload/") || !strings.Contains(uploaded, "storely/store-1/") {
		t.Fatal(url, uploaded)
	}
	if !s.Owns("store-1", url) || s.Owns("store-2", url) {
		t.Fatal("ownership")
	}
	for _, foreign := range []string{
		"https://evil.example/store-1/00000000000000000000000000000000.jpg",
		"https://img.example.com/store-1/../store-2/00000000000000000000000000000000.jpg",
		"/uploads/store-1/00000000000000000000000000000000.jpg",
	} {
		if s.Owns("store-1", foreign) {
			t.Fatal("accepted", foreign)
		}
	}
}
