package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"

	"github.com/sandeep/nepsetradingemail/backend/internal/services/sendgrid"
)

// automationTestDB is a schema with every migration in it, and two customers:
// 901 sends from a.example and 902 from b.example.
func automationTestDB(t *testing.T) *sqlx.DB {
	t.Helper()

	db := emptyTestDB(t)
	runAllMigrations(t, db)

	db.MustExec(`INSERT INTO app_accounts (id, name, plan) VALUES (901, 'Asha Traders', 'Free'), (902, 'Bikash Books', 'Free')`)
	db.MustExec(`INSERT INTO app_domains (id, account_id, domain, type, status, from_email, from_name) VALUES
		(1, 901, 'a.example', 'sending', 'verified', 'hello@a.example', 'Asha'),
		(2, 902, 'b.example', 'sending', 'verified', '', '')`)

	return db
}

func runAllMigrations(t *testing.T, db *sqlx.DB) {
	t.Helper()

	files, _ := filepath.Glob(filepath.Join("..", "database", "migrations", "*.up.sql"))
	slices.Sort(files)

	for _, f := range files {
		migration, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}

		if _, err := db.Exec(string(migration)); err != nil {
			t.Fatalf("%s: %v", filepath.Base(f), err)
		}
	}
}

// call runs a handler as an account and checks the status it answers with.
func call(t *testing.T, want int, handler echo.HandlerFunc, accountID int, method, query string, id, body interface{}) map[string]interface{} {
	t.Helper()

	payload := ""
	if body != nil {
		raw, _ := json.Marshal(body)
		payload = string(raw)
	}

	param := ""
	if id != nil {
		param = fmt.Sprint(id)
	}

	status, answer := waServe(t, handler, method, "/"+query, strings.NewReader(payload), "application/json", accountID, param)
	if status != want {
		t.Fatalf("%s %s as %d: got %d, want %d: %v", method, query, accountID, status, want, answer)
	}

	return answer
}

func dataOf(answer map[string]interface{}) map[string]interface{} {
	data, _ := answer["data"].(map[string]interface{})

	return data
}

func idOf(answer map[string]interface{}) int {
	id, _ := dataOf(answer)["id"].(float64)

	return int(id)
}

type m = map[string]interface{}

// ============================================================
// Lists and subscribers
// ============================================================

func TestEmailBookKeepsAccountsApart(t *testing.T) {
	db := automationTestDB(t)
	lists, people, imports := NewListHandler(nil, db), NewSubscriberHandler(nil, db), NewImportHandler(db, nil)

	mine := idOf(call(t, 201, lists.Create, 901, "POST", "", nil, m{"name": " Newsletter "}))
	theirs := idOf(call(t, 201, lists.Create, 902, "POST", "", nil, m{"name": "Newsletter"}))
	call(t, 409, lists.Create, 901, "POST", "", nil, m{"name": "Newsletter"})
	call(t, 400, lists.Create, 901, "POST", "", nil, m{"name": "  "})
	call(t, 400, lists.Create, 0, "POST", "", nil, m{"name": "Nobody's"})

	asha := idOf(call(t, 200, people.Create, 901, "POST", "", nil, m{"email": "Same@Example.com", "name": "A", "lists": []int{mine}}))
	other := idOf(call(t, 200, people.Create, 902, "POST", "", nil, m{"email": "same@example.com", "name": "B", "lists": []int{theirs}}))
	call(t, 409, people.Create, 901, "POST", "", nil, m{"email": "same@example.com"})
	call(t, 400, people.Create, 901, "POST", "", nil, m{"email": "not an address"})
	call(t, 400, people.Create, 901, "POST", "", nil, m{"email": "new@example.com", "lists": []int{theirs}})

	// Nothing of another account can be read or changed
	call(t, 404, lists.Get, 902, "GET", "", mine, nil)
	call(t, 404, lists.Update, 902, "PUT", "", mine, m{"name": "Taken"})
	call(t, 404, lists.Delete, 902, "DELETE", "", mine, nil)
	call(t, 404, people.Get, 902, "GET", "", asha, nil)
	call(t, 404, people.Update, 902, "PUT", "", asha, m{"name": "Taken"})
	call(t, 404, people.Delete, 902, "DELETE", "", asha, nil)
	call(t, 400, people.Update, 901, "PUT", "", asha, m{"lists": []int{mine, theirs}})
	call(t, 400, lists.Get, 901, "GET", "", "0 OR 1=1", nil)

	for _, id := range []int{901, 902} {
		page := dataOf(call(t, 200, people.List, id, "GET", "?search=SAME&status=enabled", nil, nil))
		if page["total"] != 1.0 {
			t.Fatalf("account %d sees %v subscribers, want 1", id, page["total"])
		}
	}

	// A list of another account finds nobody, and SQL is never run
	if page := dataOf(call(t, 200, people.List, 902, "GET", "?list_id="+strconv.Itoa(mine), nil, nil)); page["total"] != 0.0 {
		t.Fatalf("a list of another account shows %v people", page["total"])
	}

	if page := dataOf(call(t, 200, people.List, 901, "GET", "?search=%25", nil, nil)); page["total"] != 0.0 {
		t.Fatalf("%% matched %v people", page["total"])
	}

	call(t, 400, people.List, 901, "GET", "?query=1=1", nil, nil)

	// Deleting named people never touches others, whoever they belong to
	if got := dataOf(call(t, 200, people.DeleteAll, 901, "DELETE", "", nil, m{"ids": []int{other}})); got["deleted"] != 0.0 {
		t.Fatalf("deleted %v people of another account", got["deleted"])
	}

	if got := dataOf(call(t, 200, people.DeleteAll, 901, "DELETE", "", nil, m{"ids": []int{}})); got["deleted"] != 0.0 {
		t.Fatalf("naming nobody deleted %v people", got["deleted"])
	}

	if got := dataOf(call(t, 200, people.DeleteAll, 901, "DELETE", "", nil, nil)); got["deleted"] != 1.0 {
		t.Fatalf("deleted %v people, want the account's one", got["deleted"])
	}

	call(t, 200, people.Get, 902, "GET", "", other, nil)

	// The plan's limit holds for imports, and counts only new people
	db.MustExec(`UPDATE app_account_settings SET value = '{"Free": {"max_subscribers": 3, "monthly_emails": 2}}' WHERE key = 'plan_limits'`)
	rows := []m{{"email": "1@x.co", "name": "One"}, {"email": "2@x.co"}, {"email": "2@X.co", "name": "Two"}, {"email": "bad"}, {"email": "3@x.co"}, {"email": "4@x.co"}}
	got := dataOf(call(t, 200, imports.ImportJSON, 901, "POST", "", nil, m{"subscribers": rows, "list_ids": []int{mine}}))

	if got["added"] != 3.0 || got["over_limit"] != 1.0 || got["failed"] != 1.0 || got["skipped"] != 2.0 {
		t.Fatalf("import: %v", got)
	}

	call(t, 403, people.Create, 901, "POST", "", nil, m{"email": "5@x.co"})

	if got := dataOf(call(t, 200, imports.ImportJSON, 901, "POST", "", nil, m{"subscribers": rows[:1]})); got["successful"] != 1.0 || got["added"] != 0.0 {
		t.Fatalf("importing somebody again: %v", got)
	}

	call(t, 400, imports.ImportJSON, 901, "POST", "", nil, m{"subscribers": rows, "list_ids": []int{theirs}})

	var names []string
	db.Select(&names, "SELECT name FROM email_subscribers WHERE account_id = 901 ORDER BY email")

	if !slices.Equal(names, []string{"One", "Two", ""}) {
		t.Fatalf("names: %q", names)
	}

	if list := dataOf(call(t, 200, lists.Get, 901, "GET", "", mine, nil)); list["subscriber_count"] != 3.0 {
		t.Fatalf("list has %v people, want 3", list["subscriber_count"])
	}
}

func TestUnsubscribedStaysUnsubscribed(t *testing.T) {
	db := automationTestDB(t)
	people, imports, page := NewSubscriberHandler(nil, db), NewImportHandler(db, nil), NewUnsubscribeHandler(db)

	id := idOf(call(t, 200, people.Create, 901, "POST", "", nil, m{"email": "p@x.co"}))
	call(t, 200, people.Create, 902, "POST", "", nil, m{"email": "p@x.co"})

	var token string
	db.Get(&token, "SELECT token FROM email_subscribers WHERE id = $1", id)

	open := func(handler echo.HandlerFunc, method, token string) (int, string) {
		rec := httptest.NewRecorder()
		c := echo.New().NewContext(httptest.NewRequest(method, "/", nil), rec)
		c.SetParamNames("token")
		c.SetParamValues(token)

		if err := handler(c); err != nil {
			t.Fatal(err)
		}

		return rec.Code, rec.Body.String()
	}

	status := func(account int) (s string) {
		db.Get(&s, "SELECT status FROM email_subscribers WHERE account_id = $1 AND email = 'p@x.co'", account)
		return s
	}

	// Mail programs open links to check them, so opening changes nothing
	if code, body := open(page.Ask, "GET", token); code != 200 || !strings.Contains(body, "Asha Traders") || !strings.Contains(body, "<button") || status(901) != "enabled" {
		t.Fatalf("opening the link: %d, status %s, %s", code, status(901), body)
	}

	if code, _ := open(page.Confirm, "POST", token); code != 200 || status(901) != "unsubscribed" || status(902) != "enabled" {
		t.Fatalf("unsubscribing: %d, %s, other account %s", code, status(901), status(902))
	}

	for _, bad := range []string{"nope", "00000000-0000-0000-0000-000000000000"} {
		if code, _ := open(page.Confirm, "POST", bad); code != 404 {
			t.Fatalf("token %q: %d", bad, code)
		}
	}

	call(t, 400, people.Update, 901, "PUT", "", id, m{"status": "enabled"})
	call(t, 200, people.Delete, 901, "DELETE", "", id, nil)

	if again := dataOf(call(t, 200, people.Create, 901, "POST", "", nil, m{"email": "P@x.co", "status": "enabled"})); again["status"] != "unsubscribed" {
		t.Fatalf("added again as %v", again["status"])
	}

	call(t, 200, people.DeleteAll, 901, "DELETE", "", nil, nil)
	call(t, 200, imports.ImportJSON, 901, "POST", "", nil, m{"subscribers": []m{{"email": "p@x.co"}}})

	if status(901) != "unsubscribed" {
		t.Fatalf("imported again as %s", status(901))
	}
}

// ============================================================
// Automations
// ============================================================

type fakeMail struct {
	To, From, FromName, Subject, HTML, Text, Unsubscribe string
}

// fakeMailbox takes emails and answers with whatever answer says.
type fakeMailbox struct {
	mu     sync.Mutex
	mails  []fakeMail
	answer func(fakeMail) int
}

func newFakeMailbox(t *testing.T) *fakeMailbox {
	f := &fakeMailbox{}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Personalizations []struct{ To []struct{ Email string } }
			From             struct{ Email, Name string }
			Subject          string
			Content          []struct{ Type, Value string }
			Headers          map[string]string
		}
		json.NewDecoder(r.Body).Decode(&p)

		mail := fakeMail{To: p.Personalizations[0].To[0].Email, From: p.From.Email, FromName: p.From.Name, Subject: p.Subject,
			Text: p.Content[0].Value, HTML: p.Content[1].Value, Unsubscribe: p.Headers["List-Unsubscribe"]}

		f.mu.Lock()
		defer f.mu.Unlock()

		status := 202
		if f.answer != nil {
			status = f.answer(mail)
		}

		if status == 0 {
			panic(http.ErrAbortHandler) // the connection breaks
		}

		if status == 202 {
			f.mails = append(f.mails, mail)
		}

		w.WriteHeader(status)
	}))

	t.Cleanup(server.Close)
	t.Cleanup(sendgrid.OverrideAPIBaseForTest(server.URL))

	return f
}

// got returns the emails since the last time, as "address: subject".
func (f *fakeMailbox) got() []string {
	f.mu.Lock()
	defer f.mu.Unlock()

	lines := []string{}
	for _, mail := range f.mails {
		lines = append(lines, mail.To+": "+mail.Subject)
	}

	slices.Sort(lines)
	f.mails = nil

	return lines
}

func expectMails(t *testing.T, f *fakeMailbox, when string, want ...string) {
	t.Helper()

	if got := f.got(); !slices.Equal(got, append([]string{}, want...)) {
		t.Fatalf("%s: got %q, want %q", when, got, want)
	}
}

func mailStep(subject string) m {
	return m{"step_type": "send_email", "config": m{"subject": subject, "body": "Hello {name}"}}
}

func waitStep(minutes int) m {
	return m{"step_type": "wait", "delay_minutes": minutes}
}

func automationBody(listID interface{}, steps ...m) m {
	return m{"name": "Welcome", "trigger_type": "subscriber_added", "trigger_config": m{"list_id": listID}, "steps": steps}
}

type automationTest struct {
	*testing.T
	db     *sqlx.DB
	h      *AutomationHandler
	people *SubscriberHandler
	runner *AutomationRunner
	mail   *fakeMailbox
}

func newAutomationTest(t *testing.T) automationTest {
	db := automationTestDB(t)
	runner := NewAutomationRunner(db, "test-key", "https://site.example/")

	return automationTest{t, db, NewAutomationHandler(db), NewSubscriberHandler(nil, db), runner, newFakeMailbox(t)}
}

func (a automationTest) list(account int, name string) int {
	a.Helper()
	return idOf(call(a.T, 201, NewListHandler(nil, a.db).Create, account, "POST", "", nil, m{"name": name}))
}

func (a automationTest) join(account int, email string, lists ...int) int {
	a.Helper()
	return idOf(call(a.T, 200, a.people.Create, account, "POST", "", nil, m{"email": email, "name": "Ram", "lists": lists}))
}

// start makes an automation and switches it on.
func (a automationTest) start(account int, body m) int {
	a.Helper()

	id := idOf(call(a.T, 201, a.h.Create, account, "POST", "", nil, body))
	if on := dataOf(call(a.T, 200, a.h.ToggleStatus, account, "PUT", "", id, nil)); on["is_active"] != true {
		a.Fatalf("not switched on: %v", on)
	}

	return id
}

// later moves everybody's next step the given minutes closer.
func (a automationTest) later(minutes int) {
	a.db.MustExec("UPDATE app_automation_runs SET next_at = next_at - make_interval(mins => $1)", minutes)
}

func (a automationTest) round() {
	for a.runner.Round() {
	}
}

func (a automationTest) count(query string, args ...interface{}) (n int) {
	a.Helper()

	if err := a.db.Get(&n, query, args...); err != nil {
		a.Fatal(err)
	}

	return n
}

func TestAutomationSendsItsSeries(t *testing.T) {
	a := newAutomationTest(t)
	list, theirList := a.list(901, "News"), a.list(902, "News")
	other := a.list(901, "Other")

	a.join(901, "before@x.co", list)
	id := a.start(901, automationBody(list, mailStep("One, {name}"), waitStep(60), mailStep("Two")))
	theirs := a.start(902, automationBody(theirList, mailStep("Theirs")))

	a.join(901, "p@x.co", list)
	a.join(901, "elsewhere@x.co", other)
	a.join(902, "p@x.co", theirList)

	a.round()

	a.mail.mu.Lock()
	for _, mail := range a.mail.mails {
		from, name := "hello@a.example", "Asha"
		if mail.Subject == "Theirs" {
			from, name = "no-reply@b.example", "Bikash Books"
		}

		if mail.From != from || mail.FromName != name || !strings.Contains(mail.HTML, "Hello Ram") || !strings.Contains(mail.Text, "Hello Ram") {
			t.Fatalf("wrong email: %+v", mail)
		}

		link := strings.Trim(mail.Unsubscribe, "<>")
		if !strings.HasPrefix(link, "https://site.example/api/unsubscribe/") || !strings.Contains(mail.HTML, link) || !strings.Contains(mail.Text, link) {
			t.Fatalf("no unsubscribe link: %+v", mail)
		}
	}
	a.mail.mu.Unlock()

	expectMails(t, a.mail, "the first round", "p@x.co: One, Ram", "p@x.co: Theirs")
	a.round()
	a.later(59)
	a.round()
	expectMails(t, a.mail, "before the wait is over")
	a.later(1)
	a.round()
	expectMails(t, a.mail, "after the wait", "p@x.co: Two")
	a.later(100000)
	a.round()
	expectMails(t, a.mail, "after the series")

	if n := a.count("SELECT COUNT(*) FROM app_automation_runs WHERE status <> 'finished'"); n != 0 {
		t.Fatalf("%d runs didn't finish", n)
	}

	// Leaving and joining again doesn't start it again
	a.db.MustExec("DELETE FROM email_list_members")
	a.db.MustExec("INSERT INTO email_list_members (list_id, subscriber_id) SELECT $1, id FROM email_subscribers WHERE account_id = 901 AND email = 'p@x.co'", list)
	a.round()
	expectMails(t, a.mail, "joining again")

	// Every address of another account's automation answers as if it weren't there
	call(t, 404, a.h.Get, 902, "GET", "", id, nil)
	call(t, 404, a.h.Update, 902, "PUT", "", id, automationBody(nil, mailStep("Taken")))
	call(t, 404, a.h.ToggleStatus, 902, "PUT", "", id, nil)
	call(t, 404, a.h.Delete, 902, "DELETE", "", id, nil)

	if logs := call(t, 200, a.h.GetLogs, 902, "GET", "", id, nil); len(logs["data"].([]interface{})) != 0 {
		t.Fatalf("another account reads the logs: %v", logs)
	}

	logs := call(t, 200, a.h.GetLogs, 901, "GET", "", id, nil)["data"].([]interface{})
	if first := logs[0].(m); len(logs) != 2 || first["email"] != "p@x.co" || first["status"] != "sent" {
		t.Fatalf("logs: %v", logs)
	}

	if shown := call(t, 200, a.h.List, 902, "GET", "", nil, nil)["data"].([]interface{}); len(shown) != 1 || shown[0].(m)["id"] != float64(theirs) {
		t.Fatalf("account 902 sees %v", shown)
	}

	options := dataOf(call(t, 200, a.h.Options, 902, "GET", "", nil, nil))
	if len(options["lists"].([]interface{})) != 1 || len(options["senders"].([]interface{})) != 1 || options["monthly_used"] != 1.0 {
		t.Fatalf("options of 902: %v", options)
	}

	// Lists and senders of another account can't be used
	call(t, 400, a.h.Create, 902, "POST", "", nil, automationBody(list, mailStep("x")))
	call(t, 400, a.h.Create, 902, "POST", "", nil, m{"name": "x", "trigger_type": "subscriber_added", "trigger_config": m{"sender_id": 1}})

	call(t, 409, NewListHandler(nil, a.db).Delete, 901, "DELETE", "", list, nil)
	call(t, 200, a.h.Delete, 901, "DELETE", "", id, nil)
	call(t, 200, NewListHandler(nil, a.db).Delete, 901, "DELETE", "", list, nil)
}

// However often a step comes round, and with two servers at once, a person gets an email once.
func TestAutomationNeverSendsTwice(t *testing.T) {
	a := newAutomationTest(t)
	a.start(901, automationBody(nil, mailStep("One"), mailStep("Two")))

	want := []string{}
	for i := range 30 {
		address := fmt.Sprintf("%02d@x.co", i)
		a.join(901, address)
		want = append(want, address+": One", address+": Two")
	}

	second := NewAutomationRunner(a.db, "test-key", "https://site.example")

	var wg sync.WaitGroup
	for _, runner := range []*AutomationRunner{a.runner, second, a.runner} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			runner.Round()
		}()
	}
	wg.Wait()
	a.round()
	expectMails(t, a.mail, "two servers", want...)

	a.db.MustExec("UPDATE app_automation_runs SET status = 'active', last_step_id = NULL, last_order = 0, next_at = NOW()")
	a.round()
	expectMails(t, a.mail, "going through the steps again")

	if used := a.count("SELECT monthly_email_count FROM app_accounts WHERE id = 901"); used != 60 {
		t.Fatalf("counted %d emails, want 60", used)
	}
}

func TestAutomationStopsForPeopleWhoLeft(t *testing.T) {
	a := newAutomationTest(t)
	list := a.list(901, "News")

	body := automationBody(list, mailStep("One"), waitStep(10), mailStep("Two"))
	body["trigger_config"].(m)["exit_criteria"] = "no_longer_meets_entry"
	a.start(901, body)

	ids := map[string]int{}
	for _, name := range []string{"stays", "unsubscribes", "offlist", "disabled", "suppressed", "deleted"} {
		ids[name] = a.join(901, name+"@x.co", list)
	}

	a.round()

	if n := len(a.mail.got()); n != 6 {
		t.Fatalf("%d first emails, want 6", n)
	}

	call(t, 200, a.people.Update, 901, "PUT", "", ids["unsubscribes"], m{"status": "unsubscribed"})
	call(t, 200, a.people.Update, 901, "PUT", "", ids["offlist"], m{"lists": []int{}})
	call(t, 200, a.people.Update, 901, "PUT", "", ids["disabled"], m{"status": "disabled"})
	call(t, 200, a.people.Delete, 901, "DELETE", "", ids["deleted"], nil)
	a.db.MustExec("INSERT INTO app_suppression_list (email) VALUES ('Suppressed@x.co')")

	a.later(10)
	a.round()
	expectMails(t, a.mail, "after people left", "stays@x.co: Two")
}

func TestAutomationWaitsWhenItCannotSend(t *testing.T) {
	a := newAutomationTest(t)
	a.db.MustExec(`UPDATE app_account_settings SET value = '{"Free": {"max_subscribers": -1, "monthly_emails": 3}}' WHERE key = 'plan_limits'`)
	a.start(901, automationBody(nil, mailStep("Hi")))

	sent := func() int { return a.count("SELECT monthly_email_count FROM app_accounts WHERE id = 901") }
	logged := func(status string) int {
		return a.count("SELECT COUNT(*) FROM app_automation_logs WHERE status = $1", status)
	}

	// Our own SendGrid account is refused: everybody waits, nobody is lost
	a.mail.answer = func(fakeMail) int { return 401 }
	a.join(901, "1@x.co")
	a.round()

	if logged("waiting") != 1 || sent() != 0 {
		t.Fatalf("refused: %d waiting, %d counted", logged("waiting"), sent())
	}

	// Busy: tried again later, at most five times
	a.mail.answer = func(fakeMail) int { return 429 }
	for range 4 {
		a.later(1000)
		a.round()
	}

	if logged("waiting") != 1 {
		t.Fatalf("busy: %d waiting", logged("waiting"))
	}

	a.mail.answer = nil
	a.later(1000)
	a.round()
	expectMails(t, a.mail, "working again", "1@x.co: Hi")

	// An address that is refused is skipped, and the next person still gets theirs
	a.mail.answer = func(mail fakeMail) int {
		if mail.To == "2@x.co" {
			return 400
		}
		return 202
	}
	a.join(901, "2@x.co")
	a.join(901, "3@x.co")
	a.round()
	expectMails(t, a.mail, "a refused address", "3@x.co: Hi")

	if logged("failed") != 1 || sent() != 2 {
		t.Fatalf("refused address: %d failed, %d counted", logged("failed"), sent())
	}

	// The connection breaks after the email was handed over: it may have arrived, so it isn't sent again
	a.mail.answer = func(fakeMail) int { return 0 }
	a.join(901, "4@x.co")
	a.round()
	a.mail.answer = nil
	a.later(1000)
	a.round()
	expectMails(t, a.mail, "after a broken connection")

	if logged("unknown") != 1 || sent() != 3 {
		t.Fatalf("broken connection: %d unknown, %d counted", logged("unknown"), sent())
	}

	// The plan's emails are used up: the rest goes out next month
	a.join(901, "5@x.co")
	a.round()
	expectMails(t, a.mail, "over the plan")

	a.db.MustExec("UPDATE app_accounts SET email_count_reset_at = NOW() - INTERVAL '32 days' WHERE id = 901")
	a.round()
	expectMails(t, a.mail, "the next month", "5@x.co: Hi")

	if sent() != 1 {
		t.Fatalf("the new month starts at %d", sent())
	}

	// Without a sending domain everybody waits
	a.db.MustExec("UPDATE app_domains SET status = 'pending' WHERE id = 1")
	a.join(901, "6@x.co")
	a.round()
	expectMails(t, a.mail, "without a domain")
	a.db.MustExec("UPDATE app_domains SET status = 'verified' WHERE id = 1")
	a.later(5)
	a.round()
	expectMails(t, a.mail, "with a domain again", "6@x.co: Hi")

	// A server that stopped in the middle of an email doesn't repeat it
	a.db.MustExec("UPDATE app_automation_logs SET status = 'sending', created_at = NOW() - INTERVAL '10 minutes' WHERE status = 'sent'")
	a.round()

	if logged("sending") != 0 {
		t.Fatal("interrupted sends stay open")
	}
}

func TestAutomationChangedOnTheWay(t *testing.T) {
	a := newAutomationTest(t)
	id := a.start(901, automationBody(nil, mailStep("A"), waitStep(10), mailStep("B"), waitStep(10), mailStep("C")))
	a.join(901, "p@x.co")
	a.round()
	a.later(10)
	a.round()
	expectMails(t, a.mail, "two of three", "p@x.co: A", "p@x.co: B")

	saved := func() []m {
		steps := []m{}
		for _, raw := range dataOf(call(t, 200, a.h.Get, 901, "GET", "", id, nil))["steps"].([]interface{}) {
			steps = append(steps, raw.(m))
		}
		return steps
	}

	// Taking out the steps already done, the one the person stands on included, skips nobody and repeats nothing
	steps := saved()
	call(t, 200, a.h.Update, 901, "PUT", "", id, automationBody(nil, steps[2], mailStep("New"), steps[4]))

	if after := saved(); len(after) != 3 || after[0]["id"] != steps[2]["id"] || after[2]["id"] != steps[4]["id"] {
		t.Fatalf("steps lost their ids: %v", after)
	}

	a.later(10)
	a.round()
	expectMails(t, a.mail, "after the change", "p@x.co: C", "p@x.co: New")

	// A running automation stays complete, and steps of another one can't be taken over
	call(t, 400, a.h.Update, 901, "PUT", "", id, automationBody(nil))
	call(t, 400, a.h.Update, 901, "PUT", "", id, automationBody(nil, mailStep("")))

	before := a.count("SELECT COUNT(*) FROM app_automation_steps WHERE automation_id = $1", id)
	stolen := saved()[0]
	call(t, 201, a.h.Create, 902, "POST", "", nil, automationBody(nil, stolen))

	if n := a.count("SELECT COUNT(*) FROM app_automation_steps WHERE automation_id = $1", id); n != before {
		t.Fatalf("%d steps left, want %d", n, before)
	}

	// Off pauses, on carries on, and people who joined while it was off aren't let in
	call(t, 200, a.h.Update, 901, "PUT", "", id, automationBody(nil, mailStep("X"), waitStep(10), mailStep("Y")))
	a.join(901, "q@x.co")
	a.round()
	expectMails(t, a.mail, "a new person", "q@x.co: X")
	call(t, 200, a.h.ToggleStatus, 901, "PUT", "", id, nil)
	a.join(901, "off@x.co")
	a.later(10)
	a.round()
	expectMails(t, a.mail, "switched off")
	call(t, 200, a.h.ToggleStatus, 901, "PUT", "", id, nil)
	a.round()
	expectMails(t, a.mail, "switched on again", "q@x.co: Y")
}

func TestAutomationOnlyStartsComplete(t *testing.T) {
	a := newAutomationTest(t)

	for what, body := range map[string]m{
		"nothing in it":  automationBody(nil),
		"only a wait":    automationBody(nil, waitStep(5)),
		"no message":     automationBody(nil, m{"step_type": "send_email", "config": m{"subject": "Hi"}}),
		"half a button":  automationBody(nil, m{"step_type": "send_email", "config": m{"subject": "Hi", "body": "x", "button_text": "Go"}}),
		"no subject yet": automationBody(nil, mailStep(" ")),
	} {
		id := idOf(call(t, 201, a.h.Create, 901, "POST", "", nil, body))
		if status, answer := waServe(t, a.h.ToggleStatus, "PUT", "/", nil, "", 901, strconv.Itoa(id)); status != 400 {
			t.Fatalf("%s: %d %v", what, status, answer)
		}
	}

	for what, body := range map[string]m{
		"no name":           {"trigger_type": "subscriber_added"},
		"unknown start":     {"name": "x", "trigger_type": "campaign_open"},
		"unknown step":      automationBody(nil, m{"step_type": "shell"}),
		"no wait":           automationBody(nil, waitStep(0)),
		"endless wait":      automationBody(nil, waitStep(1<<30)),
		"script for a link": automationBody(nil, m{"step_type": "send_email", "config": m{"button_url": "javascript:alert(1)"}}),
	} {
		if status, answer := waServe(t, a.h.Create, "POST", "/", strings.NewReader(mustJSON(body)), "application/json", 901, ""); status != 400 {
			t.Fatalf("%s: %d %v", what, status, answer)
		}
	}

	a.db.MustExec("UPDATE app_domains SET status = 'pending' WHERE id = 1")
	id := idOf(call(t, 201, a.h.Create, 901, "POST", "", nil, automationBody(nil, mailStep("Hi"))))
	call(t, 400, a.h.ToggleStatus, 901, "PUT", "", id, nil)

	preview := dataOf(call(t, 200, a.h.Preview, 901, "POST", "", nil, m{"subject": "Hi {name}", "body": "<script>x</script>\n\nSee https://a.example/x?a=1&b=2."}))
	if html := preview["html"].(string); preview["subject"] != "Hi Asha" || strings.Contains(html, "<script>") ||
		!strings.Contains(html, `href="https://a.example/x?a=1&amp;b=2"`) || !strings.Contains(html, "Asha Traders") {
		t.Fatalf("preview: %v", preview)
	}
}

func mustJSON(v interface{}) string {
	raw, _ := json.Marshal(v)

	return string(raw)
}

func TestAutomationSenders(t *testing.T) {
	db := automationTestDB(t)
	db.MustExec(`INSERT INTO app_users (id, email, name, password_hash) VALUES (1, 'u@x.co', 'U', 'x')`)
	db.MustExec(`INSERT INTO app_accounts (id, name) VALUES (903, 'Second shop')`)
	db.MustExec(`INSERT INTO app_account_members (account_id, user_id) VALUES (901, 1), (903, 1)`)
	db.MustExec(`UPDATE app_domains SET verified_at = '2026-01-02' WHERE id = 1`)

	// 902 added the domain of 901 too, and even earlier, but 901 verified it first
	db.MustExec(`INSERT INTO app_domains (id, account_id, domain, type, status, from_email, from_name, verified_at) VALUES
		(-1, 902, 'a.example', 'sending', 'verified', 'hello@a.example', 'Not Asha', '2026-01-03'),
		(4, 903, 'a.example', 'sending', 'verified', 'boss@bank.example', 'Second', '2026-01-04'),
		(5, 902, 'c.example', 'sending', 'pending', '', '', NULL),
		(6, 902, 'd.example', 'site', 'verified', '', '', NULL)`)

	for account, want := range map[int]string{901: "hello@a.example", 902: "no-reply@b.example", 903: "no-reply@a.example"} {
		senders, err := automationSenders(db, account)
		if err != nil || len(senders) != 1 || senders[0].FromEmail != want {
			t.Fatalf("account %d sends from %+v (%v), want %s", account, senders, err, want)
		}
	}

	// With a code of its own in the DNS, 902 has shown that the domain is theirs too
	db.MustExec("UPDATE app_domains SET verification_hash = $1 WHERE id = -1", newDomainCode())
	if senders, err := automationSenders(db, 902); err != nil || len(senders) != 2 {
		t.Fatalf("902 with its own code sends from %+v (%v)", senders, err)
	}
}

// Every account proves with its own code that a domain is theirs.
func TestDomainCodes(t *testing.T) {
	mine, theirs := newDomainCode(), newDomainCode()
	if len(mine) != 32 || mine == theirs {
		t.Fatalf("codes %q and %q", mine, theirs)
	}

	records := []string{"v=spf1 -all", "nepsefilling-domain-verification=" + mine, "nepsefilling-domain-verification=" + newDomainCode()}
	if got := verifyTXT(records, nil, mine).Status; got != "pass" {
		t.Fatal("the first of two codes:", got)
	}
	if got := verifyTXT([]string{records[2], records[1]}, nil, mine).Status; got != "pass" {
		t.Fatal("the second of two codes:", got)
	}
	if got := verifyTXT(records, nil, theirs).Status; got != "fail" {
		t.Fatal("somebody else's code:", got)
	}

	db := automationTestDB(t)
	db.MustExec(`UPDATE app_domains SET verification_hash = 'old', verified_at = NOW()`)
	db.MustExec(`INSERT INTO app_domains (id, account_id, domain, status, verification_hash) VALUES
		(11, 902, 'a.example', 'pending', 'old'), (12, 902, 'alone.example', 'pending', 'old')`)

	migration, err := os.ReadFile("../database/migrations/040_domain_codes.up.sql")
	if err != nil {
		t.Fatal(err)
	}

	code := func(id int) (hash string) {
		if err := db.Get(&hash, "SELECT verification_hash FROM app_domains WHERE id = $1", id); err != nil {
			t.Fatal(err)
		}
		return hash
	}

	db.MustExec(string(migration))
	fresh := code(11)
	db.MustExec(string(migration))

	if code(1) != "old" || code(12) != "old" || len(fresh) != 32 || code(11) != fresh {
		t.Fatalf("after the migration: %q, %q, %q then %q", code(1), code(12), fresh, code(11))
	}
}

// Automations from before accounts had their own never start sending by themselves,
// and running the migrations again leaves everything as it is.
func TestAutomationMigration(t *testing.T) {
	db := automationTestDB(t)
	db.MustExec(`INSERT INTO app_users (id, email, name, password_hash, role) VALUES (1, 'u@x.co', 'U', 'x', 'superadmin')`)
	db.MustExec(`INSERT INTO app_account_members (account_id, user_id) VALUES (902, 1)`)
	db.MustExec(`INSERT INTO app_automations (id, name, trigger_type, is_active, account_id) VALUES
		(101, 'Old', 'subscriber_added', true, NULL), (102, 'Running', 'subscriber_added', true, 901)`)

	runAllMigrations(t, db)
	runAllMigrations(t, db)

	var rows []struct {
		ID        int  `db:"id"`
		AccountID *int `db:"account_id"`
		IsActive  bool `db:"is_active"`
	}
	if err := db.Select(&rows, "SELECT id, account_id, is_active FROM app_automations ORDER BY id"); err != nil {
		t.Fatal(err)
	}

	if len(rows) != 2 || rows[0].AccountID == nil || *rows[0].AccountID != 902 || rows[0].IsActive || *rows[1].AccountID != 901 || !rows[1].IsActive {
		t.Fatalf("after the migrations: %+v", rows)
	}
}

func TestPlanMonthIsNepals(t *testing.T) {
	// 18:30 UTC on the 31st is already the 1st in Nepal
	start, next := planMonth(time.Date(2026, 12, 31, 18, 30, 0, 0, time.UTC))
	if start.Month() != time.January || start.Year() != 2027 || next.Month() != time.February {
		t.Fatalf("month from %v to %v", start, next)
	}
}
