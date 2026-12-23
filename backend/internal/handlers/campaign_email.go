package handlers

import (
	"fmt"
	"html"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	nethtml "golang.org/x/net/html"
)

// campaignContent is what somebody wrote or designed for a campaign.
type campaignContent struct {
	Subject    string `json:"subject" db:"subject"`
	Preheader  string `json:"preheader" db:"preheader"`
	Kind       string `json:"content_type" db:"content_type"` // plain: a message we lay out. html: a whole page
	Body       string `json:"body" db:"body"`
	ButtonText string `json:"button_text" db:"button_text"`
	ButtonURL  string `json:"button_url" db:"button_url"`
}

const (
	campaignMaxPage   = 1 << 20 // bytes of a designed email. Its pictures are links, so this is plenty
	campaignMaxDesign = 3 << 20
	campaignSendLimit = 400 << 10 // what goes out per person; mail programs cut longer ones off anyway

	// Stands for the unsubscribe link until we know who the email goes to. An
	// address, because the page that lays emails out only lets addresses through.
	unsubscribeMark = "https://unsubscribe.invalid/"
)

var (
	// What a customer's email may ask us to fill in. The ones in double braces are
	// what the shared templates use, so an email that was made for those works too.
	campaignTags = []struct {
		pattern *regexp.Regexp
		becomes string
	}{
		{regexp.MustCompile(`\{\{\s*\.Subscriber\.(?:Name|FirstName)\s*\}\}|\{Name\}`), "{name}"},
		{regexp.MustCompile(`\{\{\s*\.Subscriber\.Email\s*\}\}`), "{email}"},
		{regexp.MustCompile(`\{\{\s*UnsubscribeURL\s*\.?\s*\}\}|\{unsubscribe\}`), unsubscribeMark},
		{regexp.MustCompile(`\{\{\s*TrackLink\s+(?:"|&quot;)([^"{}]*?)(?:"|&quot;)\s*\.?\s*\}\}`), "$1"},
	}
	campaignSubjectTag = regexp.MustCompile(`\{\{\s*\.Campaign\.Subject\s*\}\}`)
	unknownTag         = regexp.MustCompile(`\{\{[^{}]{0,200}\}\}`)

	bodyStart       = regexp.MustCompile(`(?i)<body[^>]*>`)
	bodyEnd         = regexp.MustCompile(`(?i)</body\s*>`)
	wholePage       = regexp.MustCompile(`(?i)<html[\s>]`)
	unsubscribeLink = regexp.MustCompile(`(?i)href\s*=\s*["']?` + regexp.QuoteMeta(unsubscribeMark))
	pastedPicture   = regexp.MustCompile(`(?i)(?:src\s*=\s*["']?|url\(\s*["']?)data:image/`)
	picture         = regexp.MustCompile(`(?i)<img\s`)
	spaces          = regexp.MustCompile(`[ \t\r\f\x{00a0}\x{feff}]+`)
	manyLines       = regexp.MustCompile(`\n[ ]*(?:\n[ ]*)+`)
)

// checkCampaignContent says what is wrong with an email. A draft may have gaps;
// one that is about to go out has to be complete.
func checkCampaignContent(content campaignContent, complete bool) error {
	link, err := url.Parse(content.ButtonURL)

	switch {
	case content.Kind != "plain" && content.Kind != "html":
		return automationMistake("Choose whether you write the email or design it")
	case utf8.RuneCountInString(content.Subject) > automationMaxSubject:
		return automationMistake(fmt.Sprintf("The subject can have up to %d characters", automationMaxSubject))
	case utf8.RuneCountInString(content.Preheader) > automationMaxSubject:
		return automationMistake(fmt.Sprintf("The preview text can have up to %d characters", automationMaxSubject))
	case content.Kind == "plain" && utf8.RuneCountInString(content.Body) > automationMaxBody:
		return automationMistake("The message is too long")
	case len(content.Body) > campaignMaxPage:
		return automationMistake("This design is too large. Use smaller or fewer pictures and blocks.")
	case utf8.RuneCountInString(content.ButtonText) > 60:
		return automationMistake("The button text can have up to 60 characters")
	case content.ButtonURL != "" && (err != nil || link.Host == "" || (link.Scheme != "http" && link.Scheme != "https")):
		return automationMistake("The button link must start with https://")
	}

	if !complete {
		return nil
	}

	switch {
	case content.Subject == "":
		return automationMistake("Write a subject first")
	case content.Kind == "plain" && strings.TrimSpace(content.Body) == "":
		return automationMistake("Write a message first")
	case content.Kind == "html" && !picture.MatchString(content.Body) && pageText(content.Body) == "":
		return automationMistake("The email is still empty. Design it first.")
	case (content.ButtonText == "") != (content.ButtonURL == ""):
		return automationMistake("The button needs both a text and a link")
	case content.Kind == "html" && strings.Contains(content.Body, "cdn.tools.unlayer.com/image/placeholder"):
		return automationMistake("A picture in the design is still empty. Choose one, or take it out.")
	case content.Kind == "html" && pastedPicture.MatchString(content.Body):
		return automationMistake("A picture in this email is pasted in, and Gmail doesn’t show those. Upload it in the design and send again.")
	}

	mail := newCampaignMail(content, "")
	if tag := unknownTag.FindString(mail.subject + " " + mail.page); tag != "" {
		return automationMistake("We can’t fill in " + html.UnescapeString(tag) + ". Take it out, or use {name} for the person’s name.")
	}

	if len(mail.page) > campaignSendLimit {
		return automationMistake("This email is too large to send. Take out some blocks.")
	}

	return nil
}

// campaignMail is a campaign's email, ready but for the person it goes to.
type campaignMail struct {
	subject, page, text string
}

// newCampaignMail lays a campaign's email out once. Whatever kind it is, it ends
// up with an unsubscribe link.
func newCampaignMail(content campaignContent, from string) campaignMail {
	fill := func(s string) string {
		for _, tag := range campaignTags {
			s = tag.pattern.ReplaceAllString(s, tag.becomes)
		}

		return s
	}

	subject := campaignSubjectTag.ReplaceAllString(content.Subject, "")
	subject = strings.Join(strings.Fields(fill(subject)), " ")

	mail := campaignMail{subject: subject}

	if content.Kind == "plain" {
		_, mail.page, mail.text = renderAutomationEmail(automationStepConfig{
			Subject: subject, Body: fill(content.Body), ButtonText: fill(content.ButtonText), ButtonURL: content.ButtonURL,
		}, "{name}", from, unsubscribeMark)
	} else {
		page := fill(campaignSubjectTag.ReplaceAllLiteralString(content.Body, html.EscapeString(subject)))
		if !wholePage.MatchString(page) {
			page = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n" +
				"<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>" + html.EscapeString(subject) +
				"</title>\n</head>\n<body>\n" + page + "\n</body>\n</html>"
		}

		mail.text = strings.ReplaceAll(pageText(page), unsubscribeMark, "")

		if !unsubscribeLink.MatchString(withoutComments(page)) {
			page = beforeEnd(page, `<p style="margin:0;padding:20px 12px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#5c6661;">`+
				`You get this email because you are a subscriber of `+html.EscapeString(from)+`.<br><a href="`+unsubscribeMark+`" style="color:#5c6661;">Unsubscribe</a></p>`)
		}

		mail.page = page
		mail.text += "\n\n--\nYou get this email because you are a subscriber of " + from + ".\nUnsubscribe: " + unsubscribeMark
	}

	if preheader := strings.TrimSpace(fill(content.Preheader)); preheader != "" {
		mail.page = afterStart(mail.page, `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">`+html.EscapeString(preheader)+`</div>`)
	}

	return mail
}

// to fills in one person. Every tag is looked at once, so a name that looks like
// a tag stays a name.
func (mail campaignMail) to(name, email, unsubscribe string) (subject, page, text string) {
	if name = strings.Join(strings.Fields(name), " "); name == "" {
		name = "there"
	}

	plain := strings.NewReplacer("{name}", name, "{email}", email, unsubscribeMark, unsubscribe)
	safe := strings.NewReplacer("{name}", html.EscapeString(name), "{email}", html.EscapeString(email), unsubscribeMark, html.EscapeString(unsubscribe))

	return plain.Replace(mail.subject), safe.Replace(mail.page), plain.Replace(mail.text)
}

func afterStart(page, piece string) string {
	if at := bodyStart.FindStringIndex(page); at != nil {
		return page[:at[1]] + piece + page[at[1]:]
	}

	return page
}

func beforeEnd(page, piece string) string {
	if ends := bodyEnd.FindAllStringIndex(page, -1); ends != nil {
		at := ends[len(ends)-1][0]

		return page[:at] + piece + page[at:]
	}

	return page + piece
}

var pageComment = regexp.MustCompile(`(?s)<!--.*?-->`)

func withoutComments(page string) string { return pageComment.ReplaceAllString(page, "") }

// pageText is what a page says, for mail programs that show no design.
func pageText(page string) string {
	var out strings.Builder

	reader := nethtml.NewTokenizer(strings.NewReader(page))
	hidden, link := 0, ""

	for {
		kind := reader.Next()
		if kind == nethtml.ErrorToken {
			break
		}

		token := reader.Token()

		switch kind {
		case nethtml.TextToken:
			if hidden == 0 {
				out.WriteString(strings.ReplaceAll(token.Data, "\n", " "))
			}
		case nethtml.StartTagToken, nethtml.SelfClosingTagToken:
			switch token.Data {
			case "style", "script", "head", "title":
				if kind == nethtml.StartTagToken {
					hidden++
				}
			case "body":
				hidden = 0 // a head may be left open
			case "br":
				out.WriteString("\n")
			case "li":
				out.WriteString("\n- ")
			case "a":
				link = ""
				for _, a := range token.Attr {
					if a.Key == "href" && (strings.HasPrefix(a.Val, "http://") || strings.HasPrefix(a.Val, "https://")) {
						link = a.Val
					}
				}
			case "img":
				for _, a := range token.Attr {
					if a.Key == "alt" && hidden == 0 {
						out.WriteString(a.Val)
					}
				}
			}
		case nethtml.EndTagToken:
			switch token.Data {
			case "style", "script", "head", "title":
				hidden = max(hidden-1, 0)
			case "a":
				if link != "" && link != unsubscribeMark && hidden == 0 {
					out.WriteString(" (" + link + ")")
				}

				link = ""
			case "p", "div", "tr", "table", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6":
				out.WriteString("\n")
			}
		}
	}

	text := spaces.ReplaceAllString(out.String(), " ")

	return strings.TrimSpace(manyLines.ReplaceAllString(text, "\n\n"))
}
