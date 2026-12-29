package shop

import (
	"regexp"
	"slices"
	"strings"
)

// Theme is how a paid store dresses its own page. An empty value means the
// standard look.
type Theme struct {
	Layout       string `json:"layout,omitempty"`
	Corners      string `json:"corners,omitempty"`
	Font         string `json:"font,omitempty"`
	Background   string `json:"background,omitempty"`
	Banner       string `json:"banner,omitempty"`
	Headline     string `json:"headline,omitempty"`
	About        string `json:"about,omitempty"`
	Announcement string `json:"announcement,omitempty"`
	FooterNote   string `json:"footer_note,omitempty"`
	Instagram    string `json:"instagram,omitempty"`
	TikTok       string `json:"tiktok,omitempty"`
	X            string `json:"x,omitempty"`
}

// handles only: a full address here could send buyers anywhere
var handleRe = regexp.MustCompile(`^[A-Za-z0-9_.]{1,30}$`)

// clean checks a theme sent by the owner of storeID.
func (t Theme) clean(s *Shop, storeID string) (Theme, error) {
	choice := func(v string, allowed ...string) error {
		if v == "" || slices.Contains(allowed, v) {
			return nil
		}
		return Bad("Pick one of the options shown.")
	}
	for _, err := range []error{
		choice(t.Layout, "grid", "list"),
		choice(t.Corners, "rounded", "soft", "square"),
		choice(t.Font, "modern", "bold", "classic", "friendly"),
		choice(t.Background, "light", "tinted", "dark"),
	} {
		if err != nil {
			return t, err
		}
	}
	t.Headline, t.About = clip(t.Headline, 80), clip(t.About, 500)
	t.Announcement, t.FooterNote = clip(t.Announcement, 120), clip(t.FooterNote, 120)
	for _, handle := range []*string{&t.Instagram, &t.TikTok, &t.X} {
		*handle = strings.TrimPrefix(strings.TrimSpace(*handle), "@")
		if *handle != "" && !handleRe.MatchString(*handle) {
			return t, Bad("Enter just your username for social links, without the web address.")
		}
	}
	if t.Banner != "" && !s.ownsPicture(storeID, t.Banner) {
		return t, Bad("Upload your banner first.")
	}
	return t, nil
}
