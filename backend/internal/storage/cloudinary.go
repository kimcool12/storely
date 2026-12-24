package storage

import (
	"bytes"
	"context"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"path"
	"sort"
	"strconv"
	"strings"
	"time"
)

const folder = "storely/"

// delivery asks Cloudinary's CDN for the best format and quality, at most 1200px.
const delivery = "f_auto,q_auto,c_limit,w_1200"

type Cloudinary struct {
	cloud, key, secret string
	API                string // replaced in tests
}

func NewCloudinary(cloud, key, secret string) *Cloudinary {
	return &Cloudinary{cloud: cloud, key: key, secret: secret, API: "https://api.cloudinary.com"}
}

func (c *Cloudinary) Name() string { return "Cloudinary" }

func (c *Cloudinary) prefix() string {
	return "https://res.cloudinary.com/" + c.cloud + "/image/upload/" + delivery + "/" + folder
}

func (c *Cloudinary) Key(u string) (string, bool) { return strings.CutPrefix(u, c.prefix()) }

// sign is Cloudinary's scheme: the sorted parameters followed by the secret.
func sign(params map[string]string, secret string) string {
	keys := make([]string, 0, len(params))
	for k := range params {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for i, k := range keys {
		keys[i] = k + "=" + params[k]
	}
	sum := sha1.Sum([]byte(strings.Join(keys, "&") + secret))
	return hex.EncodeToString(sum[:])
}

func (c *Cloudinary) do(req *http.Request) error {
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<16))
	if res.StatusCode != http.StatusOK {
		var out struct{ Error struct{ Message string } }
		json.Unmarshal(body, &out)
		return fmt.Errorf("cloudinary answered %d: %s", res.StatusCode, out.Error.Message)
	}
	return nil
}

func (c *Cloudinary) call(ctx context.Context, action string, params map[string]string, file []byte) error {
	params["timestamp"] = strconv.FormatInt(time.Now().Unix(), 10)
	signature := sign(params, c.secret)
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	for k, v := range params {
		w.WriteField(k, v)
	}
	w.WriteField("api_key", c.key)
	w.WriteField("signature", signature)
	if file != nil {
		part, err := w.CreateFormFile("file", "picture")
		if err != nil {
			return err
		}
		part.Write(file)
	}
	w.Close()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		c.API+"/v1_1/"+url.PathEscape(c.cloud)+"/image/"+action, &body)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	return c.do(req)
}

func publicID(key string) string { return folder + strings.TrimSuffix(key, path.Ext(key)) }

func (c *Cloudinary) Put(ctx context.Context, key, _ string, data []byte) (string, error) {
	if err := c.call(ctx, "upload", map[string]string{"public_id": publicID(key)}, data); err != nil {
		return "", err
	}
	return c.prefix() + key, nil
}

func (c *Cloudinary) Delete(ctx context.Context, key string) error {
	return c.call(ctx, "destroy", map[string]string{"public_id": publicID(key), "invalidate": "true"}, nil)
}

func (c *Cloudinary) DeleteStore(ctx context.Context, storeID string) error {
	if storeID == "" {
		return errors.New("no store")
	}
	q := url.Values{"prefix": {folder + storeID + "/"}, "invalidate": {"true"}}
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		c.API+"/v1_1/"+url.PathEscape(c.cloud)+"/resources/image/upload?"+q.Encode(), nil)
	if err != nil {
		return err
	}
	req.SetBasicAuth(c.key, c.secret)
	return c.do(req)
}
