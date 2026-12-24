// Package whatsapp talks to Meta's official WhatsApp Cloud API.
package whatsapp

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"
	"unicode/utf8"
)

type Option struct{ ID, Title, Description string }

// Message is one reply. With Buttons (max 3) or Rows (max 10) it becomes an
// interactive message.
type Message struct {
	Text     string
	ImageURL string
	Buttons  []Option
	Rows     []Option
	ListName string
}

type Sender interface {
	Send(ctx context.Context, to string, m Message) error
}

// Cut shortens s to n characters; Meta rejects anything longer.
func Cut(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n-1]) + "…"
}

type obj = map[string]any

func payload(to string, m Message) obj {
	p := obj{"messaging_product": "whatsapp", "to": to}
	switch {
	case len(m.Buttons) > 0:
		var buttons []obj
		for _, b := range m.Buttons[:min(len(m.Buttons), 3)] {
			buttons = append(buttons, obj{"type": "reply", "reply": obj{"id": b.ID, "title": Cut(b.Title, 20)}})
		}
		i := obj{"type": "button", "body": obj{"text": Cut(m.Text, 1024)}, "action": obj{"buttons": buttons}}
		if m.ImageURL != "" {
			i["header"] = obj{"type": "image", "image": obj{"link": m.ImageURL}}
		}
		p["type"], p["interactive"] = "interactive", i
	case len(m.Rows) > 0:
		var rows []obj
		for _, r := range m.Rows[:min(len(m.Rows), 10)] {
			row := obj{"id": r.ID, "title": Cut(r.Title, 24)}
			if r.Description != "" {
				row["description"] = Cut(r.Description, 72)
			}
			rows = append(rows, row)
		}
		p["type"], p["interactive"] = "interactive", obj{
			"type": "list", "body": obj{"text": Cut(m.Text, 4096)},
			"action": obj{"button": Cut(m.ListName, 20), "sections": []obj{{"rows": rows}}},
		}
	default:
		p["type"], p["text"] = "text", obj{"body": Cut(m.Text, 4096), "preview_url": true}
	}
	return p
}

type Client struct {
	URL, Token, PhoneNumberID string
	HTTP                      *http.Client
}

func New(baseURL, token, phoneNumberID string) *Client {
	return &Client{baseURL, token, phoneNumberID, &http.Client{Timeout: 10 * time.Second}}
}

func (c *Client) post(ctx context.Context, body obj) error {
	raw, err := json.Marshal(body)
	if err != nil {
		return err
	}
	for attempt := 0; ; attempt++ {
		req, err := http.NewRequestWithContext(ctx, http.MethodPost,
			c.URL+"/"+c.PhoneNumberID+"/messages", bytes.NewReader(raw))
		if err != nil {
			return err
		}
		req.Header.Set("Authorization", "Bearer "+c.Token)
		req.Header.Set("Content-Type", "application/json")
		res, err := c.HTTP.Do(req)
		if err != nil {
			return err // not retried: Meta may already have the message
		}
		detail, _ := io.ReadAll(io.LimitReader(res.Body, 2048))
		res.Body.Close()
		if res.StatusCode < 300 {
			return nil
		}
		if attempt > 0 || (res.StatusCode != 429 && res.StatusCode < 500) {
			return fmt.Errorf("whatsapp %d: %s", res.StatusCode, detail)
		}
		time.Sleep(500 * time.Millisecond)
	}
}

func (c *Client) Send(ctx context.Context, to string, m Message) error {
	return c.post(ctx, payload(to, m))
}

// SendTemplate sends a pre-approved template, the only way to message someone
// who has not written to us in the last 24 hours.
func (c *Client) SendTemplate(ctx context.Context, to, name, lang string, params ...string) error {
	var p []obj
	for _, v := range params {
		p = append(p, obj{"type": "text", "text": v})
	}
	return c.post(ctx, obj{"messaging_product": "whatsapp", "to": to, "type": "template",
		"template": obj{"name": name, "language": obj{"code": lang},
			"components": []obj{{"type": "body", "parameters": p}}}})
}

// MaxMedia is the largest photo we will download.
const MaxMedia = 5 << 20

// Media downloads a photo someone sent: Meta gives its address first, and both
// requests need the token.
func (c *Client) Media(ctx context.Context, id string) ([]byte, error) {
	get := func(address string, limit int64) ([]byte, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+c.Token)
		res, err := c.HTTP.Do(req)
		if err != nil {
			return nil, err
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			return nil, fmt.Errorf("whatsapp media %d", res.StatusCode)
		}
		data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
		if err == nil && int64(len(data)) > limit {
			err = fmt.Errorf("whatsapp media is larger than %d bytes", limit)
		}
		return data, err
	}
	raw, err := get(c.URL+"/"+url.PathEscape(id), 1<<16)
	if err != nil {
		return nil, err
	}
	var info struct {
		URL string `json:"url"`
	}
	if err := json.Unmarshal(raw, &info); err != nil {
		return nil, err
	}
	return get(info.URL, MaxMedia)
}

// ShareLink opens a chat with number, with text ready to send.
func ShareLink(number, text string) string {
	return "https://wa.me/" + number + "?text=" + url.QueryEscape(text)
}
