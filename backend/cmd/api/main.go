// Command api runs the Storely backend.
//
//	go run ./cmd/api            start the server
//	go run ./cmd/api -migrate   create the tables and exit
//	go run ./cmd/api -chat      talk to the bot in this terminal
package main

import (
	"bufio"
	"context"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"storely/internal/bot"
	"storely/internal/config"
	"storely/internal/db"
	"storely/internal/mail"
	"storely/internal/server"
	"storely/internal/shop"
	wa "storely/internal/whatsapp"
)

// terminal prints replies instead of sending them.
type terminal struct{}

func (terminal) Send(_ context.Context, _ string, m wa.Message) error {
	fmt.Println("\n" + m.Text)
	for _, o := range append(m.Buttons, m.Rows...) {
		fmt.Printf("   [%s]  %s\n", o.ID, strings.TrimSpace(o.Title+"  "+o.Description))
	}
	return nil
}

func run() error {
	migrate := flag.Bool("migrate", false, "apply database migrations and exit")
	chat := flag.Bool("chat", false, "talk to the bot in the terminal (places real orders in the database)")
	flag.Parse()

	cfg, err := config.Load()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	if err := db.Migrate(ctx, pool); err != nil {
		return err
	}
	if *migrate {
		fmt.Println("Database is ready.")
		return nil
	}

	sh := &shop.Shop{DB: pool, WebURL: cfg.WebURL,
		Mail: mail.Sender(cfg.Mail)}
	defer sh.Wait()
	b := &bot.Bot{Shop: sh, WebURL: cfg.WebURL, Out: terminal{}}

	if *chat {
		fmt.Println("Type a message, or the [id] of a button. Start with: shop <store-slug>")
		in := bufio.NewScanner(os.Stdin)
		fmt.Print("\n> ")
		for n := 0; in.Scan(); n++ {
			line := strings.TrimSpace(in.Text())
			m := wa.Incoming{ID: strconv.Itoa(n), From: "2348000000000", Text: line}
			if id, ok := strings.CutPrefix(line, "["); ok {
				m.Text, m.Choice = "", strings.TrimSuffix(id, "]")
			}
			if err := b.Handle(ctx, m); err != nil {
				slog.Error("bot", "err", err)
			}
			fmt.Print("\n> ")
		}
		return nil
	}

	if cfg.WhatsAppToken == "" || cfg.PhoneNumberID == "" || cfg.AppSecret == "" {
		slog.Warn("WhatsApp keys are incomplete: replies are printed here, not sent")
	} else {
		client := wa.New(cfg.GraphURL, cfg.WhatsAppToken, cfg.PhoneNumberID)
		b.Out = client
		b.Media = client.Media
		sh.Notify = func(ctx context.Context, waID, text string, order int64) error {
			return client.Send(ctx, waID, bot.Notice(text, order))
		}
		sh.BuyerText = func(ctx context.Context, waID, text string) error {
			return client.Send(ctx, waID, wa.Message{Text: text})
		}
		if cfg.SellerTemplate != "" {
			sh.SellerText = func(ctx context.Context, to, store, order, total string) error {
				return client.SendTemplate(ctx, to, cfg.SellerTemplate, cfg.TemplateLang, store, order, total)
			}
		}
	}
	if sh.Mail == nil {
		slog.Warn("email is not set: no codes or alerts will be sent (codes are logged on http:// only)")
	}
	if cfg.BachsKey == "" || cfg.BachsWebhookSecret == "" {
		slog.Warn("Bachs keys are incomplete: plans cannot be paid for")
	}

	app := server.New(cfg, sh, b)
	b.Pictures = app.Pictures()
	slog.Info("pictures are stored on " + b.Pictures.Names())
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           app.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	go func() {
		for tick := time.NewTicker(time.Hour); ; {
			if err := sh.Housekeeping(ctx); err != nil && ctx.Err() == nil {
				slog.Warn("housekeeping failed", "err", err)
			}
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
			}
		}
	}()

	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	slog.Info("listening", "port", cfg.Port)

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdown); err != nil {
		return err
	}
	app.Close()
	return nil
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
