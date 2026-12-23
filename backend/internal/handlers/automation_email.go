package handlers

import (
	"errors"
	"html"
	"html/template"
	"log"
	"net/http"
	"regexp"
	"strings"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"
)

// ============================================================
// Who an automation sends as
// ============================================================

type automationSender struct {
	ID        int    `json:"id" db:"id"`
	Domain    string `json:"domain" db:"domain"`
	FromEmail string `json:"from_email" db:"from_email"`
	FromName  string `json:"from_name" db:"from_name"`
}

var errNoAutomationSender = errors.New("no verified sending domain")

// ownsDomain is true for a verified sending domain (d) that is the account's to
// send from. That is certain when it was verified with a code of the account's own
// (newDomainCode). Old codes were the same for every account, so there the account
// that verified the domain first keeps it, unless the same person is in both.
const ownsDomain = `(length(d.verification_hash) = 32 OR EXISTS (
	SELECT 1 FROM (
		SELECT account_id FROM app_domains
		WHERE domain = d.domain AND type = 'sending' AND status = 'verified'
		ORDER BY verified_at NULLS LAST, id LIMIT 1) first
	WHERE first.account_id = d.account_id OR EXISTS (
		SELECT 1 FROM app_account_members mine JOIN app_account_members theirs ON theirs.user_id = mine.user_id
		WHERE mine.account_id = d.account_id AND theirs.account_id = first.account_id)))`

// automationSenders lists the addresses an account can send from: one for each
// sending domain it verified. An address typed in for another domain is replaced,
// or an account could write in somebody else's name.
func automationSenders(q sqlx.Queryer, accountID int) ([]automationSender, error) {
	senders := []automationSender{}
	err := sqlx.Select(q, &senders, `
		SELECT d.id, d.domain, d.from_email, COALESCE(NULLIF(d.from_name, ''), a.name) AS from_name
		FROM app_domains d JOIN app_accounts a ON a.id = d.account_id
		WHERE d.account_id = $1 AND d.type = 'sending' AND d.status = 'verified'
			AND `+ownsDomain+`
		ORDER BY d.id`, accountID)

	for i := range senders {
		s := &senders[i]
		s.FromEmail = strings.TrimSpace(s.FromEmail)

		if !emailRegex.MatchString(s.FromEmail) || !strings.EqualFold(splitEmailDomain(s.FromEmail), s.Domain) {
			s.FromEmail = "no-reply@" + s.Domain
		}
	}

	return senders, err
}

// automationSenderFor returns the chosen sender, or the account's first one when
// id is 0.
func automationSenderFor(q sqlx.Queryer, accountID, id int) (automationSender, error) {
	senders, err := automationSenders(q, accountID)
	if err != nil {
		return automationSender{}, err
	}

	for _, s := range senders {
		if id == 0 || s.ID == id {
			return s, nil
		}
	}

	return automationSender{}, errNoAutomationSender
}

// ============================================================
// What the email looks like
// ============================================================

var (
	webLink    = regexp.MustCompile(`https?://[^\s<>"]+`)
	blankLines = regexp.MustCompile(`\n[ \t]*\n\s*`)
)

// linkUp turns the web addresses in a piece of plain text into links, and
// everything else into safe HTML.
func linkUp(text string) string {
	var out strings.Builder

	at := 0
	for _, found := range webLink.FindAllStringIndex(text, -1) {
		address := strings.TrimRight(text[found[0]:found[1]], ".,;:!?)'")
		safe := html.EscapeString(address)

		out.WriteString(html.EscapeString(text[at:found[0]]))
		out.WriteString(`<a href="` + safe + `" style="color:#0a5c3e;">` + safe + `</a>`)

		at = found[0] + len(address)
	}

	out.WriteString(html.EscapeString(text[at:]))

	return strings.ReplaceAll(out.String(), "\n", "<br>")
}

var automationEmailPage = template.Must(template.New("email").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{.Subject}}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f3;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f3;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;">
<tr><td style="padding:32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1d2521;">
{{range .Paragraphs}}<p style="margin:0 0 16px;">{{.}}</p>
{{end}}{{if .ButtonText}}<p style="margin:24px 0 8px;"><a href="{{.ButtonURL}}" style="display:inline-block;padding:12px 24px;border-radius:8px;background-color:#0a5c3e;color:#ffffff;font-weight:bold;text-decoration:none;">{{.ButtonText}}</a></p>
{{end}}</td></tr>
</table>
<p style="margin:20px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#5c6661;">You get this email because you are a subscriber of {{.From}}.<br><a href="{{.Unsubscribe}}" style="color:#5c6661;">Unsubscribe</a></p>
</td></tr>
</table>
</body>
</html>`))

// renderAutomationEmail fills in the subscriber's name and lays the email out.
func renderAutomationEmail(cfg automationStepConfig, name, from, unsubscribe string) (subject, page, text string) {
	if name = strings.Join(strings.Fields(name), " "); name == "" {
		name = "there"
	}

	fill := strings.NewReplacer("{name}", name, "{Name}", name)
	subject, body, button := fill.Replace(cfg.Subject), fill.Replace(cfg.Body), fill.Replace(cfg.ButtonText)

	var paragraphs []template.HTML
	for _, p := range blankLines.Split(strings.TrimSpace(body), -1) {
		paragraphs = append(paragraphs, template.HTML(linkUp(p)))
	}

	if cfg.ButtonURL == "" {
		button = ""
	}

	var out strings.Builder
	if err := automationEmailPage.Execute(&out, map[string]interface{}{
		"Subject": subject, "Paragraphs": paragraphs, "ButtonText": button, "ButtonURL": cfg.ButtonURL,
		"From": from, "Unsubscribe": unsubscribe,
	}); err != nil {
		log.Printf("[automations] Could not lay out an email: %v", err)
	}

	text = body
	if button != "" {
		text += "\n\n" + button + ": " + cfg.ButtonURL
	}

	text += "\n\n--\nYou get this email because you are a subscriber of " + from + ".\nUnsubscribe: " + unsubscribe

	return subject, out.String(), text
}

// ============================================================
// Unsubscribing
// ============================================================

var (
	unsubscribeToken = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
	unsubscribePage  = template.Must(template.New("unsubscribe").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{{.Title}}</title>
<style>
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; box-sizing: border-box; background: #f3f4f3; color: #1d2521; font: 1rem/1.6 system-ui, sans-serif; }
main { max-width: 26rem; padding: 2.5rem 2rem; border-radius: 1rem; background: #fff; text-align: center; }
h1 { margin: 0 0 .5rem; font-size: 1.5rem; line-height: 1.25; text-wrap: balance; }
p { margin: 0; color: #4d5752; overflow-wrap: anywhere; }
button { margin-top: 1.5rem; padding: .75rem 1.5rem; border: 0; border-radius: .5rem; background: #0a5c3e; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
button:focus-visible { outline: 3px solid #7cc4a4; outline-offset: 2px; }
</style>
</head>
<body>
<main>
<h1>{{.Title}}</h1>
<p>{{.Text}}</p>
{{if .Ask}}<form method="post"><button type="submit">Unsubscribe</button></form>{{end}}
</main>
</body>
</html>`))
)

// UnsubscribeHandler is the page behind the link at the bottom of every
// automation and campaign email. It needs no sign-in: the token in the link stands for one
// subscriber of one account.
type UnsubscribeHandler struct {
	db *sqlx.DB
}

func NewUnsubscribeHandler(db *sqlx.DB) *UnsubscribeHandler {
	return &UnsubscribeHandler{db: db}
}

func (h *UnsubscribeHandler) show(c echo.Context, status int, title, text string, ask bool) error {
	var out strings.Builder
	if err := unsubscribePage.Execute(&out, map[string]interface{}{"Title": title, "Text": text, "Ask": ask}); err != nil {
		return err
	}

	c.Response().Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'")

	return c.HTML(status, out.String())
}

type unsubscriber struct {
	ID        int    `db:"id"`
	AccountID int    `db:"account_id"`
	Email     string `db:"email"`
	From      string `db:"name"`
	Status    string `db:"status"`
}

func (h *UnsubscribeHandler) find(c echo.Context) (person unsubscriber, ok bool) {
	token := c.Param("token")
	if !unsubscribeToken.MatchString(token) {
		return person, false
	}

	err := h.db.Get(&person, `SELECT s.id, s.account_id, s.email, s.status, a.name
		FROM email_subscribers s JOIN app_accounts a ON a.id = s.account_id WHERE s.token = $1`, token)

	return person, err == nil
}

// Ask shows a button. Opening the link alone changes nothing, because mail
// programs open links to check them.
func (h *UnsubscribeHandler) Ask(c echo.Context) error {
	if c.Param("token") == "test" {
		return h.show(c, http.StatusOK, "This was a test email", "In the real one, this link unsubscribes whoever gets it.", false)
	}

	person, ok := h.find(c)
	if !ok {
		return h.show(c, http.StatusNotFound, "This link doesn’t work any more", "You won’t get emails through it.", false)
	}

	if person.Status == "unsubscribed" {
		return h.show(c, http.StatusOK, "You are unsubscribed", person.Email+" gets no more emails from "+person.From+".", false)
	}

	return h.show(c, http.StatusOK, "Unsubscribe from "+person.From+"?", person.Email+" will get no more emails from them.", true)
}

// Confirm unsubscribes. Mail programs with their own unsubscribe button post here too.
func (h *UnsubscribeHandler) Confirm(c echo.Context) error {
	person, ok := h.find(c)
	if !ok {
		return h.show(c, http.StatusNotFound, "This link doesn’t work any more", "You won’t get emails through it.", false)
	}

	if err := h.unsubscribe(person); err != nil {
		log.Printf("[automations] Could not unsubscribe %d: %v", person.ID, err)

		return h.show(c, http.StatusInternalServerError, "That didn’t work", "Please try again in a moment.", true)
	}

	return h.show(c, http.StatusOK, "You are unsubscribed", person.Email+" gets no more emails from "+person.From+".", false)
}

func (h *UnsubscribeHandler) unsubscribe(person unsubscriber) error {
	tx, err := h.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	for _, change := range []struct {
		query string
		args  []interface{}
	}{
		{"UPDATE email_subscribers SET status = 'unsubscribed', updated_at = NOW() WHERE id = $1", []interface{}{person.ID}},
		{"INSERT INTO email_unsubscribes (account_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING", []interface{}{person.AccountID, person.Email}},
		{"UPDATE app_automation_runs SET status = 'left', updated_at = NOW() WHERE subscriber_id = $1 AND status = 'active'", []interface{}{person.ID}},
	} {
		if _, err := tx.Exec(change.query, change.args...); err != nil {
			return err
		}
	}

	return tx.Commit()
}
