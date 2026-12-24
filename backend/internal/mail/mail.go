// Package mail sends plain text email over SMTP.
package mail

import (
	"fmt"
	"mime"
	"net"
	"net/smtp"
	"strings"
)

var oneLine = strings.NewReplacer("\r", " ", "\n", " ")

// Sender returns nil when SMTP is not configured.
func Sender(host, port, user, password, from string) func(to, subject, body string) error {
	if host == "" || from == "" {
		return nil
	}
	return func(to, subject, body string) error {
		var auth smtp.Auth
		if user != "" {
			auth = smtp.PlainAuth("", user, password, host)
		}
		to = oneLine.Replace(to)
		msg := fmt.Sprintf("From: Storely <%s>\r\nTo: %s\r\nSubject: %s\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n%s\r\n",
			from, to, mime.QEncoding.Encode("utf-8", oneLine.Replace(subject)), body)
		return smtp.SendMail(net.JoinHostPort(host, port), auth, from, []string{to}, []byte(msg))
	}
}
