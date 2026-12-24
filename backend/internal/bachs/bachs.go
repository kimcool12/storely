// Package bachs is a small client for the Bachs payments API (docs.bachs.io).
package bachs

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type Client struct {
	URL, Key string
	HTTP     *http.Client
}

// New picks the sandbox or live address from the key, unless one is given.
func New(url, key string) *Client {
	if url == "" {
		url = "https://api.bachs.io"
		if strings.HasPrefix(key, "sk_sandbox_") {
			url = "https://sandbox-api.bachs.io"
		}
	}
	return &Client{strings.TrimRight(url, "/"), key, &http.Client{Timeout: 15 * time.Second}}
}

type Checkout struct {
	ID  string `json:"checkout_id"`
	URL string `json:"checkout_url"`
}

type Request struct {
	PaymentID, Email, Name string
	Naira                  int64
	ReturnURL              string // must be a public address; empty to omit
}

// Checkout creates a hosted payment page for a one-off naira payment.
func (c *Client) Checkout(ctx context.Context, r Request) (Checkout, error) {
	body := map[string]any{
		"pricing":              map[string]string{"currency": "NGN", "amount": fmt.Sprintf("%d.00", r.Naira)},
		"customer":             map[string]string{"email": r.Email, "name": r.Name},
		"payment_method_types": []string{"NGN_BANK_TRANSFER", "NGN_CARD"},
		"reference":            r.PaymentID,
		"metadata":             map[string]string{"payment_id": r.PaymentID},
	}
	if r.ReturnURL != "" {
		body["success_url"], body["cancel_url"] = r.ReturnURL, r.ReturnURL
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return Checkout{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.URL+"/v1/checkout-sessions", bytes.NewReader(raw))
	if err != nil {
		return Checkout{}, err
	}
	req.Header.Set("Authorization", "Bearer "+c.Key)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Idempotency-Key", "payment_"+r.PaymentID)
	res, err := c.HTTP.Do(req)
	if err != nil {
		return Checkout{}, err
	}
	defer res.Body.Close()
	answer, _ := io.ReadAll(io.LimitReader(res.Body, 1<<16))
	if res.StatusCode >= 300 {
		return Checkout{}, fmt.Errorf("bachs %d: %s", res.StatusCode, answer)
	}
	var out Checkout
	if err := json.Unmarshal(answer, &out); err != nil || out.ID == "" || out.URL == "" {
		return out, errors.New("bachs: unexpected checkout response")
	}
	return out, nil
}

// Verify checks the X-Bachs-Signature-V2 header: "t=<unix>,v1=<hex hmac>".
func Verify(secret, header string, body []byte, now time.Time) bool {
	if secret == "" {
		return false
	}
	var stamp string
	var sent [][]byte
	for _, part := range strings.Split(header, ",") {
		k, v, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch k {
		case "t":
			stamp = v
		case "v1":
			if b, err := hex.DecodeString(v); err == nil {
				sent = append(sent, b)
			}
		}
	}
	t, err := strconv.ParseInt(stamp, 10, 64)
	if err != nil || now.Sub(time.Unix(t, 0)).Abs() > 5*time.Minute {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(stamp + "."))
	mac.Write(body)
	want := mac.Sum(nil)
	for _, s := range sent {
		if hmac.Equal(s, want) {
			return true
		}
	}
	return false
}

type Event struct {
	ID   string `json:"id"`
	Type string `json:"type"`
	Data struct {
		CheckoutID    string `json:"checkout_id"`
		PaymentStatus string `json:"payment_status"`
		Amount        string `json:"amount"`
		Currency      string `json:"currency"`
	} `json:"data"`
}
