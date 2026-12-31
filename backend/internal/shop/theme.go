package shop

import (
	"reflect"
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

	// the website builder, on the Business plan
	Header   string    `json:"header,omitempty"`
	Loader   string    `json:"loader,omitempty"`
	Sections []Section `json:"sections,omitempty"`
}

// Section is one block of a built website, shown in the order saved.
type Section struct {
	Type     string   `json:"type"`
	Title    string   `json:"title,omitempty"`
	Text     string   `json:"text,omitempty"`
	Image    string   `json:"image,omitempty"`
	Button   string   `json:"button,omitempty"`
	Items    []Block  `json:"items,omitempty"`
	Products []string `json:"products,omitempty"`
	Hidden   bool     `json:"hidden,omitempty"`
}

// Block is a question and answer, or one picture of a gallery.
type Block struct {
	Title string `json:"title,omitempty"`
	Text  string `json:"text,omitempty"`
	Image string `json:"image,omitempty"`
}

var sectionTypes = []string{"hero", "products", "featured", "story", "gallery", "text", "faq", "reviews", "contact"}

const (
	maxSections = 16
	maxItems    = 8
)

// pictures lists every uploaded file the theme shows.
func (t Theme) pictures() []string {
	list := []string{t.Banner}
	for _, sec := range t.Sections {
		list = append(list, sec.Image)
		for _, item := range sec.Items {
			list = append(list, item.Image)
		}
	}
	return slices.DeleteFunc(list, func(u string) bool { return u == "" })
}

func (t Theme) withoutBuilder() Theme {
	t.Header, t.Loader, t.Sections = "", "", nil
	return t
}

func (t Theme) sameBuilder(o Theme) bool {
	return t.Header == o.Header && t.Loader == o.Loader && reflect.DeepEqual(t.Sections, o.Sections)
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
		choice(t.Header, "left", "center"),
		choice(t.Loader, "ring", "pulse", "bounce", "bar"),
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
	if err := t.cleanSections(s, storeID); err != nil {
		return t, err
	}
	return t, nil
}

func (t *Theme) cleanSections(s *Shop, storeID string) error {
	if len(t.Sections) == 0 {
		t.Sections = nil
		return nil
	}
	if len(t.Sections) > maxSections {
		return Bad("That is the most sections a page can have.")
	}
	picture := func(u string) error {
		if u != "" && !s.ownsPicture(storeID, u) {
			return Bad("Upload your pictures first.")
		}
		return nil
	}
	sells := false
	for i := range t.Sections {
		sec := &t.Sections[i]
		if !slices.Contains(sectionTypes, sec.Type) {
			return Bad("Pick one of the options shown.")
		}
		if sec.Type == "products" {
			sells = true
		}
		// buyers must always find the products and what others said
		if sec.Type == "products" || sec.Type == "reviews" {
			sec.Hidden = false
		}
		sec.Title, sec.Text = clip(sec.Title, 80), clip(sec.Text, 1000)
		sec.Button = clip(sec.Button, 30)
		if len(sec.Items) > maxItems || len(sec.Products) > maxItems {
			return Bad("That is too many items for one section.")
		}
		if err := picture(sec.Image); err != nil {
			return err
		}
		for j := range sec.Items {
			item := &sec.Items[j]
			item.Title, item.Text = clip(item.Title, 120), clip(item.Text, 500)
			if err := picture(item.Image); err != nil {
				return err
			}
		}
		for j := range sec.Products {
			sec.Products[j] = clip(sec.Products[j], 40)
		}
	}
	if !sells {
		return Bad("Keep the products section so buyers can shop.")
	}
	return nil
}
