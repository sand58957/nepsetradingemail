package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"mime/multipart"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/labstack/echo/v4"
)

type campaignTest struct {
	automationTest
	c      *CampaignHandler
	sender *CampaignRunner
}

func newCampaignTest(t *testing.T) campaignTest {
	a := newAutomationTest(t)

	return campaignTest{a, NewCampaignHandler(nil, a.db, "test-key", "https://site.example/"), NewCampaignRunner(a.db, "test-key", "https://site.example/")}
}

func (a campaignTest) draft(account int, body m) int {
	a.Helper()

	for k, v := range (m{"name": "Offer", "subject": "Hi {name}", "content_type": "plain", "body": "Come by"}) {
		if _, ok := body[k]; !ok {
			body[k] = v
		}
	}

	return idOf(call(a.T, 201, a.c.Create, account, "POST", "", nil, body))
}

func (a campaignTest) status(want, account, id int, status string) m {
	a.Helper()
	return call(a.T, want, a.c.UpdateStatus, account, "PUT", "", id, m{"status": status})
}

func (a campaignTest) read(account, id int) m {
	a.Helper()
	return dataOf(call(a.T, 200, a.c.Get, account, "GET", "", id, nil))
}

func (a campaignTest) send() {
	for a.sender.Round() {
	}
}

func (a campaignTest) used(account int) int {
	return a.count("SELECT COALESCE(monthly_email_count, 0) FROM app_accounts WHERE id = $1", account)
}

func expectFields(t *testing.T, got m, want m) {
	t.Helper()

	for k, v := range want {
		if fmt.Sprint(got[k]) != fmt.Sprint(v) {
			t.Fatalf("%s is %v, want %v, in %v", k, got[k], v, got)
		}
	}
}

func TestCampaignsKeepAccountsApart(t *testing.T) {
	a := newCampaignTest(t)
	templates := NewTemplateHandler(nil, nil, a.db)

	mine, theirs := a.list(901, "Shoppers"), a.list(902, "Readers")
	a.join(901, "mine@x.co", mine)
	a.join(902, "theirs@x.co", theirs)

	id := a.draft(901, m{"lists": []int{mine}})

	// Another account can't see it, change it, send it or send a test of it
	call(t, 404, a.c.Get, 902, "GET", "", id, nil)
	call(t, 404, a.c.GetStats, 902, "GET", "", id, nil)
	call(t, 404, a.c.Preview, 902, "GET", "", id, nil)
	call(t, 404, a.c.Update, 902, "PUT", "", id, m{"name": "Taken"})
	call(t, 404, a.c.Delete, 902, "DELETE", "", id, nil)
	call(t, 404, a.c.Test, 902, "POST", "", id, m{"subscribers": []string{"theirs@x.co"}})
	a.status(404, 902, id, "running")
	call(t, 400, a.c.Get, 901, "GET", "", "1 OR 1=1", nil)

	if page := dataOf(call(t, 200, a.c.Recipients, 902, "GET", "", id, nil)); page["total"] != 0.0 {
		t.Fatalf("recipients of another account: %v", page)
	}

	for account, want := range map[int]float64{901: 1, 902: 0} {
		if page := dataOf(call(t, 200, a.c.List, account, "GET", "?search=off&status=draft", nil, nil)); page["total"] != want {
			t.Fatalf("account %d sees %v campaigns, want %v", account, page["total"], want)
		}
	}

	// Nor can a campaign go to another account's list, or come from its domain
	call(t, 400, a.c.Create, 901, "POST", "", nil, m{"name": "Theirs", "lists": []int{mine, theirs}})
	call(t, 400, a.c.Update, 901, "PUT", "", id, m{"lists": []int{theirs}})
	call(t, 400, a.c.Create, 0, "POST", "", nil, m{"name": "Nobody's"})

	if got := dataOf(call(t, 200, a.c.Audience, 901, "GET", fmt.Sprintf("?lists=%d", theirs), nil, nil)); got["people"] != 0.0 {
		t.Fatalf("counted %v people of another account", got["people"])
	}

	call(t, 200, a.c.Update, 901, "PUT", "", id, m{"sender_id": 2})
	a.status(400, 901, id, "running")
	call(t, 200, a.c.Update, 901, "PUT", "", id, m{"sender_id": 1})

	// A change leaves out what it doesn't name
	expectFields(t, a.read(901, id), m{"subject": "Hi {name}", "body": "Come by", "sender_id": 1, "from_email": "Asha <hello@a.example>", "status": "draft"})

	everyone := a.draft(902, m{"to_everyone": true})
	a.status(200, 901, id, "running")
	a.status(200, 902, everyone, "running")
	a.send()
	expectMails(t, a.mail, "both", "mine@x.co: Hi Ram", "theirs@x.co: Hi Ram")

	// Templates
	tpl := idOf(call(t, 201, templates.Create, 901, "POST", "", nil, m{"name": "Sale", "body": "<p>Hi {name}</p>", "design": m{"body": m{}}}))
	call(t, 404, templates.Get, 902, "GET", "", tpl, nil)
	call(t, 404, templates.Update, 902, "PUT", "", tpl, m{"name": "Taken"})
	call(t, 404, templates.Preview, 902, "GET", "", tpl, nil)
	call(t, 404, templates.Delete, 902, "DELETE", "", tpl, nil)
	call(t, 403, templates.SetDefault, 901, "PUT", "", tpl, nil)
	call(t, 400, templates.Create, 901, "POST", "", nil, m{"name": " "})

	call(t, 200, templates.Update, 901, "PUT", "", tpl, m{"name": "Big sale"})
	got := dataOf(call(t, 200, templates.Get, 901, "GET", "", tpl, nil))
	expectFields(t, got, m{"name": "Big sale", "body": "<p>Hi {name}</p>"})

	if got["design"] == nil {
		t.Fatal("renaming a template lost its design")
	}

	if shown := call(t, 200, templates.Preview, 901, "GET", "", tpl, nil)["data"].(string); !strings.Contains(shown, "Hi Asha") {
		t.Fatalf("preview: %s", shown)
	}

	for account, want := range map[int]int{901: 1, 902: 0} {
		if list := call(t, 200, templates.List, account, "GET", "", nil, nil)["data"].([]interface{}); len(list) != want {
			t.Fatalf("account %d sees %d templates, want %d", account, len(list), want)
		}
	}
}

func TestCampaignGoesOnceToEverybodyWhoWantsIt(t *testing.T) {
	a := newCampaignTest(t)
	one, two := a.list(901, "One"), a.list(901, "Two")

	a.join(901, "both@x.co", one, two)
	a.join(901, "one@x.co", one)
	a.join(901, "nolist@x.co")

	for _, status := range []string{"disabled", "blocklisted", "unsubscribed"} {
		a.db.MustExec("UPDATE email_subscribers SET status = $2 WHERE id = $1", a.join(901, status+"@x.co", one), status)
	}

	a.join(901, "bounced@x.co", two)
	a.db.MustExec("INSERT INTO app_suppression_list (email) VALUES ('Bounced@X.co')")

	if got := dataOf(call(t, 200, a.c.Audience, 901, "GET", fmt.Sprintf("?lists=%d,%d", one, two), nil, nil)); got["people"] != 2.0 {
		t.Fatalf("audience: %v", got)
	}

	if got := dataOf(call(t, 200, a.c.Audience, 901, "GET", "?everyone=true", nil, nil)); got["people"] != 3.0 {
		t.Fatalf("everyone: %v", got)
	}

	id := a.draft(901, m{"lists": []int{one, two, two}, "body": "Namaste {name},\n\nsee you <soon>", "button_text": "Shop", "button_url": "https://a.example/shop", "preheader": "50% off & more"})
	started := dataOf(a.status(200, 901, id, "running"))
	expectFields(t, started, m{"status": "running", "to_send": 2, "waiting": 2})

	// Whoever joins now is too late, and somebody who leaves now gets nothing more
	a.join(901, "late@x.co", one)
	call(t, 409, a.c.Update, 901, "PUT", "", id, m{"subject": "Changed"})
	call(t, 409, a.c.Delete, 901, "DELETE", "", id, nil)
	a.status(400, 901, id, "running")
	a.status(400, 901, id, "scheduled")

	a.sender.Round()

	mail := a.mail.mails[0]
	if mail.From != "hello@a.example" || mail.FromName != "Asha" || !strings.HasPrefix(mail.Unsubscribe, "<https://site.example/api/unsubscribe/") {
		t.Fatalf("mail: %+v", mail)
	}

	for _, want := range []string{"Namaste Ram,", "see you &lt;soon&gt;", `href="https://a.example/shop"`, "50% off &amp; more", strings.Trim(mail.Unsubscribe, "<>")} {
		if !strings.Contains(mail.HTML, want) {
			t.Fatalf("no %q in %s", want, mail.HTML)
		}
	}

	if !strings.Contains(mail.Text, "Shop: https://a.example/shop") || !strings.Contains(mail.Text, strings.Trim(mail.Unsubscribe, "<>")) {
		t.Fatalf("text: %s", mail.Text)
	}

	if strings.Contains(mail.HTML+mail.Text, "unsubscribe.invalid") {
		t.Fatal("an unsubscribe link was not filled in")
	}

	expectMails(t, a.mail, "sent", "both@x.co: Hi Ram", "one@x.co: Hi Ram")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 2, "waiting": 0, "failed": 0})

	a.send()
	expectMails(t, a.mail, "again")
	a.status(400, 901, id, "running")

	if a.used(901) != 2 {
		t.Fatalf("counted %d emails", a.used(901))
	}

	page := dataOf(call(t, 200, a.c.Recipients, 901, "GET", "?status=sent,failed", id, nil))
	if page["total"] != 2.0 {
		t.Fatalf("recipients: %v", page)
	}

	// The dashboard has it too
	var activity channelActivity
	period, _ := newActivityPeriod("7d", time.Now())
	activity = *newChannelActivity("email", period, false, false)

	campaigns, err := NewDashboardHandler(nil, a.db).ownEmailActivity(901, period, &activity)
	if err != nil || activity.Sent != 2 || !activity.EverSent || activity.Campaigns != 1 || len(campaigns) != 1 || campaigns[0].Sent != 2 {
		t.Fatalf("activity: %v, %+v, %+v", err, activity, campaigns)
	}

	stats := dataOf(call(t, 200, NewDashboardHandler(nil, a.db).GetStats, 901, "GET", "", nil, nil))
	expectFields(t, stats, m{"total_campaigns": 1, "campaigns_sent": 1, "emails_sent": 2, "emails_failed": 0, "emails_this_month": 2, "monthly_emails": 12000})
	overview := dataOf(call(t, 200, NewAnalyticsHandler(nil, a.db).GetOverview, 901, "GET", "", nil, nil))
	expectFields(t, overview["campaigns"].(m), m{"total": 1, "sent": 1})
	expectFields(t, overview["subscribers"].(m), m{"active": 5, "blocklisted": 1, "unsubscribed": 1})
	stats = dataOf(call(t, 200, NewDashboardHandler(nil, a.db).GetStats, 902, "GET", "", nil, nil))
	expectFields(t, stats, m{"total_campaigns": 0, "recent_campaigns": "[]", "emails_sent": 0})

	call(t, 200, a.c.Delete, 901, "DELETE", "", id, nil)
	call(t, 404, a.c.Get, 901, "GET", "", id, nil)
}

func TestCampaignNeverSendsTwice(t *testing.T) {
	a := newCampaignTest(t)

	want := []string{}
	for i := range 60 {
		email := fmt.Sprintf("p%02d@x.co", i)
		a.join(901, email)
		want = append(want, email+": Hi Ram")
	}

	id := a.draft(901, m{"to_everyone": true})
	a.status(200, 901, id, "running")

	// Two servers at once, as during a deploy
	other := NewCampaignRunner(a.db, "test-key", "https://site.example")

	var wg sync.WaitGroup
	for _, runner := range []*CampaignRunner{a.sender, other, a.sender, other} {
		wg.Add(1)

		go func() {
			defer wg.Done()
			runner.Round()
		}()
	}

	wg.Wait()
	a.send()
	expectMails(t, a.mail, "two servers", want...)
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 60})

	if a.used(901) != 60 {
		t.Fatalf("counted %d emails", a.used(901))
	}

	// The server stopped while an email was on its way
	id = a.draft(901, m{"to_everyone": true, "subject": "Second"})
	a.status(200, 901, id, "running")
	a.db.MustExec("UPDATE email_campaign_recipients SET status = 'sending', updated_at = NOW() - INTERVAL '6 minutes' WHERE campaign_id = $1 AND email = 'p07@x.co'", id)
	a.db.MustExec("UPDATE email_campaign_recipients SET status = 'sending' WHERE campaign_id = $1 AND email = 'p08@x.co'", id)
	a.send()

	if got := a.mail.got(); len(got) != 58 || slices.Contains(got, "p07@x.co: Second") || slices.Contains(got, "p08@x.co: Second") {
		t.Fatalf("sent %d: %q", len(got), got)
	}

	// p08 may still be on its way from another server, so the campaign isn't over
	expectFields(t, a.read(901, id), m{"status": "running", "sent": 58, "unsure": 1, "waiting": 1})
	a.db.MustExec("UPDATE email_campaign_recipients SET updated_at = NOW() - INTERVAL '6 minutes' WHERE status = 'sending'")
	a.send()
	expectMails(t, a.mail, "after the restart")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 58, "unsure": 2})

	// The connection breaks after the email was handed over: nobody knows, so not again
	a.db.MustExec("DELETE FROM email_subscribers WHERE email > 'p02'")
	a.mail.answer = func(mail fakeMail) int {
		if mail.To == "p01@x.co" {
			return 0
		}

		return 202
	}

	id = a.draft(901, m{"to_everyone": true, "subject": "Third"})
	a.status(200, 901, id, "running")
	a.send()
	a.send()
	expectMails(t, a.mail, "broken connection", "p00@x.co: Third")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 1, "unsure": 1})
}

func TestCampaignPausesAndStops(t *testing.T) {
	a := newCampaignTest(t)
	for _, email := range []string{"a@x.co", "b@x.co", "c@x.co"} {
		a.join(901, email)
	}

	id := a.draft(901, m{"to_everyone": true})
	a.status(400, 901, id, "paused")
	a.status(400, 901, id, "finished")
	a.status(200, 901, id, "running")
	a.status(200, 901, id, "paused")
	a.send()
	expectMails(t, a.mail, "paused")

	// Unsubscribes while it is paused
	a.db.MustExec("UPDATE email_subscribers SET status = 'unsubscribed' WHERE email = 'b@x.co'")
	a.db.MustExec("DELETE FROM email_subscribers WHERE email = 'c@x.co'")
	expectFields(t, dataOf(a.status(200, 901, id, "running")), m{"to_send": 3, "waiting": 3})
	a.send()
	expectMails(t, a.mail, "carried on", "a@x.co: Hi Ram")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 1, "skipped": 2})

	id = a.draft(901, m{"to_everyone": true})
	a.status(200, 901, id, "running")
	a.status(200, 901, id, "cancelled")
	a.send()
	expectMails(t, a.mail, "stopped")
	a.status(400, 901, id, "running")
	expectFields(t, a.read(901, id), m{"status": "cancelled", "sent": 0, "waiting": 1})
}

func TestCampaignSchedule(t *testing.T) {
	a := newCampaignTest(t)
	list := a.list(901, "Shoppers")
	a.join(901, "a@x.co", list)

	id := a.draft(901, m{"lists": []int{list}})
	at := func(when time.Time) m { return m{"status": "scheduled", "send_at": when.Format(time.RFC3339)} }

	a.status(400, 901, id, "scheduled")
	call(t, 400, a.c.UpdateStatus, 901, "PUT", "", id, at(time.Now().Add(-time.Hour)))
	call(t, 400, a.c.UpdateStatus, 901, "PUT", "", id, at(time.Now().AddDate(2, 0, 0)))
	call(t, 200, a.c.UpdateStatus, 901, "PUT", "", id, at(time.Now().Add(time.Hour)))
	call(t, 409, a.c.Update, 901, "PUT", "", id, m{"subject": "Changed"})
	call(t, 409, NewListHandler(nil, a.db).Delete, 901, "DELETE", "", list, nil)
	a.send()
	expectMails(t, a.mail, "too early")

	// Who is on the list when it goes out counts
	a.join(901, "b@x.co", list)
	a.db.MustExec("UPDATE email_campaigns SET send_at = NOW() - INTERVAL '1 minute'")
	a.send()
	expectMails(t, a.mail, "on time", "a@x.co: Hi Ram", "b@x.co: Hi Ram")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 2})

	// Back to a draft, and changed
	id = a.draft(901, m{"lists": []int{list}})
	call(t, 200, a.c.UpdateStatus, 901, "PUT", "", id, at(time.Now().Add(time.Hour)))
	expectFields(t, dataOf(a.status(200, 901, id, "draft")), m{"status": "draft", "send_at": nil})
	call(t, 200, a.c.Update, 901, "PUT", "", id, m{"subject": "Changed"})
	call(t, 200, a.c.UpdateStatus, 901, "PUT", "", id, at(time.Now().Add(time.Hour)))

	// The domain is gone when its time comes
	a.db.MustExec("UPDATE app_domains SET status = 'pending' WHERE account_id = 901")
	a.db.MustExec("UPDATE email_campaigns SET send_at = NOW() - INTERVAL '1 minute' WHERE status = 'scheduled'")
	a.send()
	expectMails(t, a.mail, "no domain")

	if got := a.read(901, id); got["status"] != "draft" || !strings.Contains(got["status_reason"].(string), "domain") {
		t.Fatalf("scheduled without a domain: %v", got)
	}

	a.db.MustExec("UPDATE app_domains SET status = 'verified' WHERE account_id = 901")
	expectFields(t, dataOf(a.status(200, 901, id, "running")), m{"status_reason": ""})
	a.send()
	expectMails(t, a.mail, "sent by hand", "a@x.co: Changed", "b@x.co: Changed")
}

func TestCampaignKeepsToThePlan(t *testing.T) {
	a := newCampaignTest(t)
	for _, email := range []string{"a@x.co", "b@x.co", "c@x.co"} {
		a.join(901, email)
	}

	limit := func(n int) {
		a.db.MustExec(`UPDATE app_account_settings SET value = $1 WHERE key = 'plan_limits'`, fmt.Sprintf(`{"Free": {"max_subscribers": 500, "monthly_emails": %d}}`, n))
	}

	limit(2)

	id := a.draft(901, m{"to_everyone": true})
	if answer := a.status(400, 901, id, "running"); !strings.Contains(answer["message"].(string), "goes to 3 people, but your plan has 2") {
		t.Fatalf("answer: %v", answer)
	}

	// Next month has its own emails
	_, next := planMonth(time.Now())
	call(t, 200, a.c.UpdateStatus, 901, "PUT", "", id, m{"status": "scheduled", "send_at": next.Add(time.Hour).Format(time.RFC3339)})
	a.status(200, 901, id, "draft")

	// Used up on the way, for example by an automation
	limit(3)
	a.status(200, 901, id, "running")
	limit(2)
	a.send()

	if got := a.mail.got(); len(got) != 2 {
		t.Fatalf("sent %q", got)
	}

	if got := a.read(901, id); got["status"] != "paused" || got["waiting"] != 1.0 || !strings.Contains(got["status_reason"].(string), "used up") {
		t.Fatalf("over the plan: %v", got)
	}

	a.status(400, 901, id, "running")
	limit(-1)
	a.status(200, 901, id, "running")
	a.send()

	if got := a.mail.got(); len(got) != 1 || a.used(901) != 3 {
		t.Fatalf("sent %q, counted %d", got, a.used(901))
	}
}

func TestCampaignMeetsProblems(t *testing.T) {
	a := newCampaignTest(t)
	a.join(901, "good@x.co")
	a.join(901, "bad@x.co")

	answer := map[string]int{"good@x.co": 202, "bad@x.co": 400}
	a.mail.answer = func(mail fakeMail) int { return answer[mail.To] }

	id := a.draft(901, m{"to_everyone": true})
	a.status(200, 901, id, "running")
	a.send()
	expectMails(t, a.mail, "one refused", "good@x.co: Hi Ram")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 1, "failed": 1})

	if a.used(901) != 1 {
		t.Fatalf("a refused email counted: %d", a.used(901))
	}

	// The mail service is down: everything waits, and nobody is given up on at once
	answer["good@x.co"], answer["bad@x.co"] = 503, 503
	id = a.draft(901, m{"to_everyone": true})
	a.status(200, 901, id, "running")

	for range 3 {
		a.send()
	}

	expectMails(t, a.mail, "down")
	expectFields(t, a.read(901, id), m{"status": "running", "waiting": 2, "failed": 0})

	if a.count("SELECT COUNT(*) FROM email_campaigns WHERE id = $1 AND retry_at > NOW()", id) != 1 {
		t.Fatal("the campaign doesn't rest")
	}

	later := func() {
		a.db.MustExec("UPDATE email_campaigns SET retry_at = NULL")
		a.db.MustExec("UPDATE email_campaign_recipients SET next_at = NOW() - INTERVAL '1 second' WHERE status = 'waiting'")
		a.send()
	}

	// Our own key stopped working: that is nobody's fault, however long it takes
	answer["good@x.co"], answer["bad@x.co"] = 401, 401
	for range 8 {
		later()
	}

	expectFields(t, a.read(901, id), m{"status": "running", "waiting": 2, "failed": 0})

	answer["good@x.co"], answer["bad@x.co"] = 202, 503
	for range 8 {
		later()
	}

	expectMails(t, a.mail, "back", "good@x.co: Hi Ram")
	expectFields(t, a.read(901, id), m{"status": "finished", "sent": 1, "failed": 1})

	if a.used(901) != 2 {
		t.Fatalf("counted %d emails", a.used(901))
	}

	// Without a key nothing happens, and nothing is lost
	answer["bad@x.co"] = 202
	id = a.draft(901, m{"to_everyone": true})
	a.status(200, 901, id, "running")
	a.sender.own.sendGridKey = func() string { return "" }
	a.send()
	expectFields(t, a.read(901, id), m{"status": "running", "waiting": 2})
	a.sender.own.sendGridKey = func() string { return "test-key" }

	// The domain goes away on the way
	a.db.MustExec("DELETE FROM app_domains WHERE account_id = 901")
	a.send()
	expectFields(t, a.read(901, id), m{"status": "paused", "waiting": 2})
	a.status(400, 901, id, "running")
}

func TestCampaignTestEmails(t *testing.T) {
	a := newCampaignTest(t)
	id := a.draft(901, m{"body": "Hello {name}"})
	try := func(want int, to ...string) m {
		t.Helper()
		return call(t, want, a.c.Test, 901, "POST", "", id, m{"subscribers": to})
	}

	try(200, " Me@Own.co ")

	mail := a.mail.mails[0]
	if !strings.Contains(mail.HTML, "Hello Asha") || !strings.Contains(mail.HTML, "https://site.example/api/unsubscribe/test") {
		t.Fatalf("test: %s", mail.HTML)
	}

	expectMails(t, a.mail, "a test", "me@own.co: [Test] Hi Asha")
	try(400)
	try(400, "nonsense")
	try(400, "1@x.co", "2@x.co", "3@x.co", "4@x.co", "5@x.co", "6@x.co")

	// Whoever unsubscribed gets no tests either
	a.db.MustExec("INSERT INTO email_unsubscribes (account_id, email) VALUES (901, 'gone@x.co')")
	try(400, "gone@x.co")

	a.db.MustExec("INSERT INTO email_campaign_tests (account_id) SELECT 901 FROM generate_series(1, 28)")
	try(200, "me@own.co")
	try(400, "me@own.co")
	expectMails(t, a.mail, "30 a day", "me@own.co: [Test] Hi Asha")

	if a.used(901) != 2 {
		t.Fatalf("counted %d emails", a.used(901))
	}

	// A test changes nothing about the campaign
	expectFields(t, a.read(901, id), m{"status": "draft", "to_send": 0})

	a.db.MustExec("DELETE FROM app_domains WHERE account_id = 901")
	try(400, "me@own.co")
}

func TestCampaignOnlyGoesOutComplete(t *testing.T) {
	a := newCampaignTest(t)
	a.join(901, "a@x.co")

	for what, body := range map[string]m{
		"no subject":     {"to_everyone": true, "subject": " "},
		"no message":     {"to_everyone": true, "body": "\n "},
		"nobody chosen":  {},
		"empty list":     {"lists": []int{a.list(901, "Empty")}},
		"empty design":   {"to_everyone": true, "content_type": "html", "body": "<html><head><title>x</title></head><body> &nbsp;</body></html>"},
		"half a button":  {"to_everyone": true, "button_text": "Shop"},
		"unknown tag":    {"to_everyone": true, "content_type": "html", "body": "<p>Hi {{ .Subscriber.Attribs.city }}</p>"},
		"sample picture": {"to_everyone": true, "content_type": "html", "body": `<img src="https://cdn.tools.unlayer.com/image/placeholder.png">`},
		"pasted picture": {"to_everyone": true, "content_type": "html", "body": `<img src="data:image/png;base64,AAAA">`},
	} {
		if answer := a.status(400, 901, a.draft(901, body), "running"); answer["message"] == nil {
			t.Fatalf("%s: %v", what, answer)
		}
	}

	a.send()
	expectMails(t, a.mail, "incomplete")

	for what, body := range map[string]m{
		"no name":      {"name": " "},
		"long subject": {"name": "x", "subject": strings.Repeat("अ", 201)},
		"bad link":     {"name": "x", "button_url": "javascript:alert(1)"},
		"bad kind":     {"name": "x", "content_type": "markdown"},
	} {
		if answer := call(t, 400, a.c.Create, 901, "POST", "", nil, body); answer["message"] == nil {
			t.Fatalf("%s: %v", what, answer)
		}
	}

	a.draft(901, m{"subject": strings.Repeat("अ", 200)})
}

func TestCampaignMail(t *testing.T) {
	link := "https://site.example/api/unsubscribe/1"
	render := func(body, name string) (string, string) {
		_, page, text := newCampaignMail(campaignContent{Subject: "Sale", Kind: "html", Body: body, Preheader: "Psst"}, "Asha & Co").to(name, "a@x.co", link)
		return page, text
	}

	page, text := render(`<html><head><style>p{color:red}</style></head><body class="x"><p>Hi {{ .Subscriber.Name }}, {{.Campaign.Subject}}!</p><a href="https://a.example/?m={email}">Shop now</a></body></html>`, "<b>Ram</b> {email}")

	for _, want := range []string{`<body class="x"><div style="display:none`, "Psst</div><p>Hi &lt;b&gt;Ram&lt;/b&gt; {email}, Sale!</p>", "?m=a@x.co", "subscriber of Asha &amp; Co", `href="` + link + `"`, "Unsubscribe</a></p></body></html>"} {
		if !strings.Contains(page, want) {
			t.Errorf("no %q in %s", want, page)
		}
	}

	if want := "Hi <b>Ram</b> {email}, Sale!\nShop now (https://a.example/?m=a@x.co)\n\n--\nYou get this email because you are a subscriber of Asha & Co.\nUnsubscribe: " + link; text != want {
		t.Errorf("text %q, want %q", text, want)
	}

	// With a link of its own it gets no second one. One nobody can see doesn't count
	page, _ = render(`<p>Hi</p><a href='{{ UnsubscribeURL . }}'>Leave</a>`, "")
	if strings.Count(page, link) != 1 || strings.Contains(page, "because you are") || !strings.HasPrefix(page, "<!DOCTYPE html>") {
		t.Errorf("own link: %s", page)
	}

	page, _ = render(`<p>Hi {name}</p><!-- <a href="{{ UnsubscribeURL . }}">Leave</a> -->`, "")
	if !strings.Contains(page, "because you are") || !strings.Contains(page, "Hi there") {
		t.Errorf("hidden link: %s", page)
	}

	page, _ = render(`<a href="{{ TrackLink "https://a.example/x" . }}">x</a>`, "")
	if !strings.Contains(page, `<a href="https://a.example/x">x</a>`) {
		t.Errorf("tracked link: %s", page)
	}
}

func upload(t *testing.T, want int, handler echo.HandlerFunc, account int, name string, data []byte) m {
	t.Helper()

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	part, _ := writer.CreateFormFile("file", name)
	part.Write(data)
	writer.Close()

	status, answer := waServe(t, handler, "POST", "/", &form, writer.FormDataContentType(), account, "")
	if status != want {
		t.Fatalf("uploading %s: got %d, want %d: %v", name, status, want, answer)
	}

	return answer
}

func TestPictures(t *testing.T) {
	db := automationTestDB(t)
	media, show := NewMediaHandler(nil, db, "https://site.example/"), NewPictureHandler(db)

	var file bytes.Buffer
	png.Encode(&file, image.NewRGBA(image.Rect(0, 0, 40, 20)))

	picture := dataOf(upload(t, 201, media.Upload, 901, `C:\photos\दशैं.png`, file.Bytes()))
	expectFields(t, picture, m{"filename": "दशैं.png", "content_type": "image/png", "meta": m{"width": 40, "height": 20}})

	upload(t, 400, media.Upload, 901, "logo.png", []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`))
	upload(t, 400, media.Upload, 901, "page.png", []byte("<html><script>alert(1)</script>"))
	upload(t, 400, media.Upload, 901, "cut.png", file.Bytes()[:12])
	upload(t, 400, media.Upload, 901, "big.png", append(slices.Clone(file.Bytes()), make([]byte, pictureMaxSize)...))
	upload(t, 400, media.Upload, 0, "nobody.png", file.Bytes())

	open := func(name string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		c := echo.New().NewContext(httptest.NewRequest("GET", "/", nil), rec)
		c.SetParamNames("file")
		c.SetParamValues(name)

		if err := show.Show(c); err != nil {
			t.Fatal(err)
		}

		return rec
	}

	url := picture["url"].(string)
	shown := open(url[strings.LastIndex(url, "/")+1:])

	if !strings.HasPrefix(url, "https://site.example/api/pictures/") || shown.Code != 200 || !bytes.Equal(shown.Body.Bytes(), file.Bytes()) ||
		shown.Header().Get("Content-Type") != "image/png" || shown.Header().Get("X-Content-Type-Options") != "nosniff" ||
		shown.Header().Get("Access-Control-Allow-Origin") != "*" {
		t.Fatalf("%s: %d %v", url, shown.Code, shown.Header())
	}

	if open("00000000-0000-0000-0000-000000000000.png").Code != 404 || open("1' OR '1'='1").Code != 404 {
		t.Fatal("a picture that doesn't exist was shown")
	}

	id := idOf(m{"data": picture})
	call(t, 404, media.Get, 902, "GET", "", id, nil)
	call(t, 404, media.Delete, 902, "DELETE", "", id, nil)
	call(t, 200, media.Get, 901, "GET", "", id, nil)

	for account, want := range map[int]float64{901: 1, 902: 0} {
		if page := dataOf(call(t, 200, media.List, account, "GET", "", nil, nil)); page["total"] != want {
			t.Fatalf("account %d sees %v pictures, want %v", account, page["total"], want)
		}
	}

	// A picture stays as long as an email shows it
	campaigns := NewCampaignHandler(nil, db, "", "")
	campaign := idOf(call(t, 201, campaigns.Create, 901, "POST", "", nil, m{"name": "Sale", "content_type": "html", "body": `<img src="` + url + `">`}))
	call(t, 409, media.Delete, 901, "DELETE", "", id, nil)
	call(t, 200, campaigns.Delete, 901, "DELETE", "", campaign, nil)

	// The account's space is counted without the picture itself
	db.MustExec("UPDATE email_pictures SET size = $1", picturesPerOwner)
	upload(t, 400, media.Upload, 901, "more.png", file.Bytes())
	upload(t, 201, media.Upload, 902, "more.png", file.Bytes())
	call(t, 200, media.Delete, 901, "DELETE", "", id, nil)

	// The folders sort the admins' files
	folders := NewMediaFolderHandler(db, nil)
	db.MustExec("INSERT INTO app_users (id, email, name, role) VALUES (77, 'admin@x.co', 'Admin', 'admin')")
	db.MustExec("INSERT INTO app_media_folders (id, name, user_id) VALUES (5, 'Private', 77)")

	if list := call(t, 200, folders.List, 901, "GET", "", nil, nil)["data"].([]interface{}); len(list) != 0 {
		t.Fatalf("customers see the admins' folders: %v", list)
	}

	call(t, 403, folders.Delete, 901, "DELETE", "", 5, nil)
	call(t, 403, folders.Update, 901, "PUT", "", 5, m{"name": "Taken"})
}

func TestCampaignDesignsAreKept(t *testing.T) {
	a := newCampaignTest(t)
	design := m{"counters": m{"u_row": 1}, "body": m{"rows": []int{}}}
	id := a.draft(901, m{"content_type": "html", "body": "<p>Hi</p>", "design": design})

	call(t, 200, a.c.Update, 901, "PUT", "", id, m{"name": "Renamed"})

	if got, _ := json.Marshal(a.read(901, id)["design"]); string(got) != `{"body":{"rows":[]},"counters":{"u_row":1}}` {
		t.Fatalf("design: %s", got)
	}

	// Another page has another design, or none
	call(t, 200, a.c.Update, 901, "PUT", "", id, m{"body": "<p>Typed in by hand</p>"})

	if got := a.read(901, id)["design"]; got != nil {
		t.Fatalf("the old design stayed: %v", got)
	}

	// Migrations run again at every start
	runAllMigrations(t, a.db)
	expectFields(t, a.read(901, id), m{"name": "Renamed", "status": "draft"})
}
