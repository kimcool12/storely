// Package mail sends Storely's branded email over SMTP.
package mail

import (
	"bytes"
	"crypto/rand"
	"crypto/tls"
	_ "embed"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"html/template"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	"net"
	netmail "net/mail"
	"net/smtp"
	"net/textproto"
	"strings"
	"time"
)

// Message is one email. Only To, Subject and Heading are required.
type Message struct {
	To, Subject, Heading, Text, Code, ButtonText, ButtonURL, Footnote string
}

type Config struct {
	Host, Port, User, Password, From, FromName, Encryption string
}

//go:embed logo.png
var logo []byte

var page = template.Must(template.New("mail").Parse(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>{{.Subject}}</title>
</head>
<body style="margin:0;padding:0;background:#f4f7fa;font-family:Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1a2330;">
<div style="display:none;max-height:0;overflow:hidden;">{{.Text}}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fa;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #dce3ea;border-radius:16px;overflow:hidden;">
<tr><td style="background:#0b7a4b;padding:20px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="background:#ffffff;border-radius:12px;padding:3px;"><img src="cid:logo" width="34" height="34" alt="" style="display:block;border-radius:9px;"></td>
<td style="padding-left:12px;font-size:20px;font-weight:700;color:#ffffff;">Storely</td>
</tr></table>
</td></tr>
<tr><td style="padding:32px 28px;">
<h1 style="margin:0 0 12px;font-size:22px;line-height:30px;">{{.Heading}}</h1>
{{if .Text}}<p style="margin:0;font-size:15px;line-height:24px;color:#4a5668;">{{.Text}}</p>{{end}}
{{if .Code}}<div style="margin:24px 0 0;padding:18px;background:#e4f3eb;border-radius:12px;text-align:center;font-size:34px;font-weight:700;letter-spacing:10px;color:#0b7a4b;">{{.Code}}</div>{{end}}
{{if .ButtonURL}}<p style="margin:24px 0 0;"><a href="{{.ButtonURL}}" style="display:inline-block;padding:13px 24px;background:#0b7a4b;border-radius:10px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">{{.ButtonText}}</a></p>{{end}}
{{if .Footnote}}<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#6b7687;">{{.Footnote}}</p>{{end}}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #dce3ea;font-size:12px;line-height:18px;color:#6b7687;">
Storely &middot; Your store on WhatsApp and the web
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`))

var oneLine = strings.NewReplacer("\r", " ", "\n", " ")

func plain(m Message) string {
	parts := []string{m.Heading, m.Text, m.Code, m.ButtonURL, m.Footnote, "Storely"}
	var kept []string
	for _, p := range parts {
		if p != "" {
			kept = append(kept, p)
		}
	}
	return strings.Join(kept, "\n\n") + "\n"
}

func boundary() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func part(w *multipart.Writer, contentType, body string) error {
	p, err := w.CreatePart(textproto.MIMEHeader{
		"Content-Type":              {contentType + "; charset=utf-8"},
		"Content-Transfer-Encoding": {"quoted-printable"},
	})
	if err != nil {
		return err
	}
	q := quotedprintable.NewWriter(p)
	if _, err := q.Write([]byte(body)); err != nil {
		return err
	}
	return q.Close()
}

// Build returns the whole email: plain text, or HTML with the logo inside it.
func Build(from netmail.Address, m Message) ([]byte, error) {
	var html bytes.Buffer
	if err := page.Execute(&html, m); err != nil {
		return nil, err
	}

	var related bytes.Buffer
	rw := multipart.NewWriter(&related)
	rw.SetBoundary(boundary())
	if err := part(rw, "text/html", html.String()); err != nil {
		return nil, err
	}
	img, err := rw.CreatePart(textproto.MIMEHeader{
		"Content-Type":              {"image/png"},
		"Content-Transfer-Encoding": {"base64"},
		"Content-ID":                {"<logo>"},
		"Content-Disposition":       {`inline; filename="storely.png"`},
	})
	if err != nil {
		return nil, err
	}
	for s := base64.StdEncoding.EncodeToString(logo); s != ""; {
		n := min(76, len(s))
		fmt.Fprintf(img, "%s\r\n", s[:n])
		s = s[n:]
	}
	if err := rw.Close(); err != nil {
		return nil, err
	}

	var body bytes.Buffer
	aw := multipart.NewWriter(&body)
	aw.SetBoundary(boundary())
	if err := part(aw, "text/plain", plain(m)); err != nil {
		return nil, err
	}
	rp, err := aw.CreatePart(textproto.MIMEHeader{
		"Content-Type": {fmt.Sprintf(`multipart/related; boundary=%q`, rw.Boundary())},
	})
	if err != nil {
		return nil, err
	}
	rp.Write(related.Bytes())
	if err := aw.Close(); err != nil {
		return nil, err
	}

	var msg bytes.Buffer
	_, domain, _ := strings.Cut(from.Address, "@")
	fmt.Fprintf(&msg, "From: %s\r\nTo: %s\r\nSubject: %s\r\nDate: %s\r\nMessage-ID: <%s@%s>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=%q\r\n\r\n",
		from.String(), oneLine.Replace(m.To), mime.QEncoding.Encode("utf-8", oneLine.Replace(m.Subject)),
		time.Now().Format(time.RFC1123Z), boundary(), domain, aw.Boundary())
	msg.Write(body.Bytes())
	return msg.Bytes(), nil
}

// Sender returns nil when email is not configured.
func Sender(c Config) func(Message) error {
	if c.Host == "" || c.From == "" {
		return nil
	}
	if c.FromName == "" {
		c.FromName = "Storely"
	}
	return func(m Message) error {
		data, err := Build(netmail.Address{Name: c.FromName, Address: c.From}, m)
		if err != nil {
			return err
		}
		return send(c, oneLine.Replace(m.To), data)
	}
}

func send(c Config, to string, data []byte) error {
	conn, err := net.DialTimeout("tcp", net.JoinHostPort(c.Host, c.Port), 10*time.Second)
	if err != nil {
		return err
	}
	conn.SetDeadline(time.Now().Add(25 * time.Second))
	secure := &tls.Config{ServerName: c.Host}
	// port 465 speaks TLS from the first byte; others upgrade with STARTTLS
	implicit := c.Port == "465" || strings.EqualFold(c.Encryption, "ssl")
	if implicit {
		conn = tls.Client(conn, secure)
	}
	client, err := smtp.NewClient(conn, c.Host)
	if err != nil {
		conn.Close()
		return err
	}
	defer client.Close()
	if ok, _ := client.Extension("STARTTLS"); ok && !implicit {
		if err := client.StartTLS(secure); err != nil {
			return err
		}
	}
	if c.User != "" {
		if err := client.Auth(smtp.PlainAuth("", c.User, c.Password, c.Host)); err != nil {
			return err
		}
	}
	if err := client.Mail(c.From); err != nil {
		return err
	}
	if err := client.Rcpt(to); err != nil {
		return err
	}
	w, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(data); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return client.Quit()
}
