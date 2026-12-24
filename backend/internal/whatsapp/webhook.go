package whatsapp

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
)

// Incoming is one message from a user. Choice is the id of a tapped button or
// row; Image is the media id of a sent photo, with its caption in Text.
type Incoming struct {
	ID, From, Text, Choice, Image string
}

// ValidSignature proves a webhook really came from Meta.
func ValidSignature(secret, header string, body []byte) bool {
	sent, err := hex.DecodeString(strings.TrimPrefix(header, "sha256="))
	if err != nil || secret == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hmac.Equal(sent, mac.Sum(nil))
}

// Parse returns the messages in a webhook body sent to our number.
func Parse(body []byte, phoneNumberID string) ([]Incoming, error) {
	var hook struct {
		Entry []struct {
			Changes []struct {
				Value struct {
					Metadata struct {
						PhoneNumberID string `json:"phone_number_id"`
					} `json:"metadata"`
					Messages []struct {
						ID, From, Type string
						Text           struct{ Body string }
						Image          struct{ ID, Caption string }
						Interactive    struct {
							ButtonReply struct{ ID string } `json:"button_reply"`
							ListReply   struct{ ID string } `json:"list_reply"`
						}
					}
				}
			}
		}
	}
	if err := json.Unmarshal(body, &hook); err != nil {
		return nil, err
	}
	var out []Incoming
	for _, e := range hook.Entry {
		for _, c := range e.Changes {
			if phoneNumberID != "" && c.Value.Metadata.PhoneNumberID != phoneNumberID {
				continue
			}
			for _, m := range c.Value.Messages {
				choice := m.Interactive.ButtonReply.ID + m.Interactive.ListReply.ID
				out = append(out, Incoming{ID: m.ID, From: m.From, Text: m.Text.Body + m.Image.Caption, Choice: choice, Image: m.Image.ID})
			}
		}
	}
	return out, nil
}
