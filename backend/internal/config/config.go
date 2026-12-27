// Package config reads settings from the environment and an optional .env file.
package config

import (
	"bufio"
	"errors"
	"net/url"
	"os"
	"strconv"
	"strings"

	"storely/internal/mail"
	"storely/internal/storage"
)

type Config struct {
	Port, DatabaseURL, WebURL, UploadDir string
	TrustedProxies                       int

	TurnstileSecret string

	Mail mail.Config

	Storage storage.Config

	BachsKey, BachsWebhookSecret, BachsURL string

	WhatsAppToken, PhoneNumberID, AppSecret, VerifyToken string
	GraphURL, SellerTemplate, TemplateLang               string

	MetricsToken string

	AdminEmails []string
}

// loadFile sets variables from a .env file without overriding real ones.
func loadFile(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	s := bufio.NewScanner(f)
	for s.Scan() {
		line := strings.TrimSpace(strings.TrimPrefix(s.Text(), "\ufeff"))
		key, value, ok := strings.Cut(line, "=")
		if !ok || strings.HasPrefix(line, "#") {
			continue
		}
		key = strings.TrimSpace(key)
		if os.Getenv(key) == "" {
			os.Setenv(key, strings.Trim(strings.TrimSpace(value), `"'`))
		}
	}
}

func get(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func Load() (Config, error) {
	loadFile(".env")
	proxies, err := strconv.Atoi(get("TRUSTED_PROXIES", "0"))
	if err != nil {
		return Config{}, errors.New("TRUSTED_PROXIES must be a number")
	}
	c := Config{
		Port:            get("PORT", "8080"),
		DatabaseURL:     os.Getenv("DATABASE_URL"),
		WebURL:          strings.TrimRight(get("WEB_URL", "http://localhost:3000"), "/"),
		UploadDir:       get("UPLOAD_DIR", "uploads"),
		TrustedProxies:  proxies,
		TurnstileSecret: os.Getenv("TURNSTILE_SECRET_KEY"),
		Storage: storage.Config{
			R2Account: os.Getenv("R2_ACCOUNT_ID"), R2Key: os.Getenv("R2_ACCESS_KEY_ID"),
			R2Secret: os.Getenv("R2_SECRET_ACCESS_KEY"), R2Bucket: os.Getenv("R2_BUCKET"),
			R2PublicURL:     os.Getenv("R2_PUBLIC_URL"),
			CloudinaryCloud: os.Getenv("CLOUDINARY_CLOUD_NAME"), CloudinaryKey: os.Getenv("CLOUDINARY_API_KEY"),
			CloudinarySecret: os.Getenv("CLOUDINARY_API_SECRET"),
		},
		Mail: mail.Config{
			Host: os.Getenv("MAIL_HOST"), Port: get("MAIL_PORT", "587"),
			User: os.Getenv("MAIL_USERNAME"), Password: os.Getenv("MAIL_PASSWORD"),
			From: os.Getenv("MAIL_FROM_ADDRESS"), FromName: os.Getenv("MAIL_FROM_NAME"),
			Encryption: os.Getenv("MAIL_ENCRYPTION"),
		},
		BachsKey:           os.Getenv("BACHS_SECRET_KEY"),
		BachsWebhookSecret: os.Getenv("BACHS_WEBHOOK_SECRET"),
		BachsURL:           os.Getenv("BACHS_API_URL"),
		WhatsAppToken:      os.Getenv("WHATSAPP_TOKEN"),
		PhoneNumberID:      os.Getenv("WHATSAPP_PHONE_NUMBER_ID"),
		AppSecret:          os.Getenv("WHATSAPP_APP_SECRET"),
		VerifyToken:        os.Getenv("WHATSAPP_VERIFY_TOKEN"),
		GraphURL:           strings.TrimRight(get("WHATSAPP_GRAPH_URL", "https://graph.facebook.com/v24.0"), "/"),
		SellerTemplate:     os.Getenv("WHATSAPP_SELLER_TEMPLATE"),
		TemplateLang:       get("WHATSAPP_TEMPLATE_LANG", "en"),
		MetricsToken:       os.Getenv("METRICS_TOKEN"),
		AdminEmails:        strings.Fields(strings.ToLower(strings.ReplaceAll(os.Getenv("ADMIN_EMAILS"), ",", " "))),
	}
	// Cloudinary's dashboard gives all three in one line
	if u, err := url.Parse(os.Getenv("CLOUDINARY_URL")); err == nil && u.Scheme == "cloudinary" {
		c.Storage.CloudinaryCloud, c.Storage.CloudinaryKey = u.Host, u.User.Username()
		c.Storage.CloudinarySecret, _ = u.User.Password()
	}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is not set (see backend/.env.example)")
	}
	return c, nil
}

// Pictures is where uploads go, with the local folder as the last resort.
func (c Config) Pictures() storage.Config {
	s := c.Storage
	s.Dir = c.UploadDir
	return s
}
