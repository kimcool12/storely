package storage

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"
)

// R2 is Cloudflare's object storage. It speaks the S3 protocol.
type R2 struct {
	key, secret, bucket, public string
	Endpoint                    string // replaced in tests
}

func NewR2(account, key, secret, bucket, publicURL string) *R2 {
	return &R2{key: key, secret: secret, bucket: bucket, public: strings.TrimRight(publicURL, "/") + "/",
		Endpoint: "https://" + account + ".r2.cloudflarestorage.com"}
}

func (r *R2) Name() string { return "Cloudflare R2" }

func (r *R2) Key(u string) (string, bool) { return strings.CutPrefix(u, r.public) }

func hashHex(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func mac(key []byte, data string) []byte {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(data))
	return h.Sum(nil)
}

// signV4 adds an AWS Signature Version 4 to the request.
func signV4(req *http.Request, body []byte, key, secret, region string, at time.Time) {
	stamp := at.UTC().Format("20060102T150405Z")
	req.Header.Set("X-Amz-Date", stamp)
	req.Header.Set("X-Amz-Content-Sha256", hashHex(body))

	names := []string{"host"}
	values := map[string]string{"host": req.URL.Host}
	for name := range req.Header {
		lower := strings.ToLower(name)
		names = append(names, lower)
		values[lower] = strings.TrimSpace(req.Header.Get(name))
	}
	sort.Strings(names)
	var headers strings.Builder
	for _, n := range names {
		headers.WriteString(n + ":" + values[n] + "\n")
	}
	signed := strings.Join(names, ";")
	canonical := strings.Join([]string{req.Method, req.URL.EscapedPath(),
		strings.ReplaceAll(req.URL.Query().Encode(), "+", "%20"),
		headers.String(), signed, hashHex(body)}, "\n")

	scope := stamp[:8] + "/" + region + "/s3/aws4_request"
	toSign := "AWS4-HMAC-SHA256\n" + stamp + "\n" + scope + "\n" + hashHex([]byte(canonical))
	k := mac([]byte("AWS4"+secret), stamp[:8])
	k = mac(k, region)
	k = mac(k, "s3")
	k = mac(k, "aws4_request")
	req.Header.Set("Authorization", fmt.Sprintf("AWS4-HMAC-SHA256 Credential=%s/%s,SignedHeaders=%s,Signature=%s",
		key, scope, signed, hex.EncodeToString(mac(k, toSign))))
}

func (r *R2) do(ctx context.Context, method, path string, query url.Values, body []byte, headers map[string]string) ([]byte, error) {
	u := r.Endpoint + "/" + r.bucket + path
	if len(query) > 0 {
		u += "?" + query.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, method, u, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	signV4(req, body, r.key, r.secret, "auto", time.Now())
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	out, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return nil, fmt.Errorf("r2 answered %d", res.StatusCode)
	}
	return out, nil
}

func (r *R2) Put(ctx context.Context, key, contentType string, data []byte) (string, error) {
	_, err := r.do(ctx, http.MethodPut, "/"+key, nil, data, map[string]string{
		"Content-Type": contentType,
		// names are never reused, so the CDN and browsers can keep them for good
		"Cache-Control": "public, max-age=31536000, immutable",
	})
	return r.public + key, err
}

func (r *R2) Delete(ctx context.Context, key string) error {
	_, err := r.do(ctx, http.MethodDelete, "/"+key, nil, nil, nil)
	return err
}

func (r *R2) DeleteStore(ctx context.Context, storeID string) error {
	out, err := r.do(ctx, http.MethodGet, "", url.Values{"list-type": {"2"}, "prefix": {storeID + "/"}}, nil, nil)
	if err != nil {
		return err
	}
	var list struct {
		Contents []struct{ Key string }
	}
	if err := xml.Unmarshal(out, &list); err != nil {
		return err
	}
	for _, o := range list.Contents {
		if err := r.Delete(ctx, o.Key); err != nil {
			return err
		}
	}
	return nil
}
