package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"
	"github.com/lib/pq"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
	"github.com/sandeep/nepsetradingemail/backend/internal/services/sendgrid"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// ownCampaigns holds the email campaigns of one account.
//
// Admins work with the shared Listmonk campaigns; everybody else gets these, in
// the same shape. Every query names the account, which comes from the signed-in
// token and never from the request. CampaignRunner does the sending.
type ownCampaigns struct {
	db          *sqlx.DB
	book        emailBook
	sendGridKey func() string
	siteURL     string
}

func newOwnCampaigns(db *sqlx.DB, envSendGridKey, siteURL string) ownCampaigns {
	return ownCampaigns{
		db: db, book: emailBook{db}, siteURL: strings.TrimRight(siteURL, "/"),
		sendGridKey: func() string { return GetCurrentSendGridKey(db, envSendGridKey) },
	}
}

const (
	campaignTestsPerDay  = 30
	campaignTestsAtOnce  = 5
	campaignLongestAhead = 366 * 24 * time.Hour
)

type ownCampaign struct {
	ID   int    `json:"id" db:"id"`
	UUID string `json:"uuid" db:"-"`
	Name string `json:"name" db:"name"`
	campaignContent
	Design       *json.RawMessage `json:"design,omitempty" db:"design"`
	SenderID     *int             `json:"sender_id" db:"sender_id"`
	FromEmail    string           `json:"from_email" db:"-"`
	ToEveryone   bool             `json:"to_everyone" db:"to_everyone"`
	Lists        []campaignList   `json:"lists" db:"-"`
	Status       string           `json:"status" db:"status"`
	StatusReason string           `json:"status_reason" db:"status_reason"`
	SendAt       *time.Time       `json:"send_at" db:"send_at"`
	StartedAt    *time.Time       `json:"started_at" db:"started_at"`
	FinishedAt   *time.Time       `json:"finished_at" db:"finished_at"`
	CreatedAt    time.Time        `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time        `json:"updated_at" db:"updated_at"`

	// What became of it. Waiting are the ones still to come, unsure those where
	// the connection broke while the email was on its way.
	ToSend  int `json:"to_send" db:"to_send"`
	Sent    int `json:"sent" db:"sent"`
	Failed  int `json:"failed" db:"failed"`
	Skipped int `json:"skipped" db:"skipped"`
	Unsure  int `json:"unsure" db:"unsure"`
	Waiting int `json:"waiting" db:"waiting"`

	// The screens expect these from every campaign
	Type string   `json:"type" db:"-"`
	Tags []string `json:"tags" db:"-"`
}

type campaignList struct {
	ID              int    `json:"id" db:"id"`
	Name            string `json:"name" db:"name"`
	SubscriberCount int    `json:"subscriber_count" db:"subscriber_count"`
}

const (
	ownCampaignColumns = `c.id, c.name, c.subject, c.preheader, c.content_type, c.button_text, c.button_url, c.sender_id, c.to_everyone,
		c.status, c.status_reason, c.send_at, c.started_at, c.finished_at, c.created_at, c.updated_at,
		n.to_send, n.sent, n.failed, n.skipped, n.unsure, n.waiting`
	ownCampaignTables = ` FROM email_campaigns c CROSS JOIN LATERAL (
		SELECT COUNT(*) AS to_send, COUNT(*) FILTER (WHERE status = 'sent') AS sent, COUNT(*) FILTER (WHERE status = 'failed') AS failed,
			COUNT(*) FILTER (WHERE status = 'skipped') AS skipped, COUNT(*) FILTER (WHERE status = 'unknown') AS unsure,
			COUNT(*) FILTER (WHERE status IN ('waiting', 'sending')) AS waiting
		FROM email_campaign_recipients WHERE campaign_id = c.id) n `

	// Who a campaign goes to: $1 is the account, $2 everyone, $3 the lists
	campaignAudience = ` FROM email_subscribers s
		WHERE s.account_id = $1 AND s.status = 'enabled'
			AND ($2 OR EXISTS (SELECT 1 FROM email_list_members m JOIN email_lists l ON l.id = m.list_id AND l.account_id = $1
				WHERE m.subscriber_id = s.id AND m.list_id = ANY($3)))
			AND NOT EXISTS (SELECT 1 FROM app_suppression_list x WHERE lower(x.email) = s.email)`
)

func (o ownCampaigns) fail(c echo.Context, doing string, err error) error {
	var mistake automationMistake
	if errors.As(err, &mistake) {
		return response.BadRequest(c, string(mistake))
	}

	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Campaign not found")
	}

	if errors.Is(err, errUnknownEmailList) {
		return response.BadRequest(c, "One of the lists doesn’t exist any more. Choose the lists again.")
	}

	log.Printf("[campaigns] %s: %v", doing, err)

	return response.InternalError(c, "Something went wrong. Please try again.")
}

// ============================================================
// Reading
// ============================================================

// dress fills in what the campaigns' own rows don't say: their lists and sender.
func (o ownCampaigns) dress(accountID int, campaigns []ownCampaign) error {
	ids := make([]int, len(campaigns))
	at := make(map[int]int, len(campaigns))

	for i := range campaigns {
		campaigns[i].Lists, campaigns[i].Tags, campaigns[i].Type = []campaignList{}, []string{}, "regular"
		ids[i], at[campaigns[i].ID] = campaigns[i].ID, i
	}

	var lists []struct {
		CampaignID int `db:"campaign_id"`
		campaignList
	}
	if err := o.db.Select(&lists, `SELECT x.campaign_id, l.id, l.name,
			(SELECT COUNT(*) FROM email_list_members m WHERE m.list_id = l.id) AS subscriber_count
		FROM email_campaign_lists x JOIN email_lists l ON l.id = x.list_id AND l.account_id = $1
		WHERE x.campaign_id = ANY($2) ORDER BY l.name, l.id`, accountID, pq.Array(ids)); err != nil {
		return err
	}

	for _, l := range lists {
		c := &campaigns[at[l.CampaignID]]
		c.Lists = append(c.Lists, l.campaignList)
	}

	senders, err := automationSenders(o.db, accountID)
	if err != nil {
		return err
	}

	for i := range campaigns {
		if s, err := pickSender(senders, campaigns[i].SenderID); err == nil {
			campaigns[i].FromEmail = fmt.Sprintf("%s <%s>", s.FromName, s.FromEmail)
		}
	}

	return nil
}

// pickSender is the chosen address, or the first when none was chosen.
func pickSender(senders []automationSender, id *int) (automationSender, error) {
	for _, s := range senders {
		if id == nil || *id == 0 || s.ID == *id {
			return s, nil
		}
	}

	return automationSender{}, errNoAutomationSender
}

func (o ownCampaigns) load(accountID, id int) (ownCampaign, error) {
	campaigns := make([]ownCampaign, 1)
	if err := o.db.Get(&campaigns[0], "SELECT c.body, c.design, "+ownCampaignColumns+ownCampaignTables+
		"WHERE c.id = $1 AND c.account_id = $2", id, accountID); err != nil {
		return ownCampaign{}, err
	}

	err := o.dress(accountID, campaigns)

	return campaigns[0], err
}

func (o ownCampaigns) List(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	page, perPage := pageOf(c)
	perPage = min(perPage, 100)
	search := "%" + searchWildcardEscaper.Replace(strings.TrimSpace(c.QueryParam("search"))) + "%"
	where := "WHERE c.account_id = $1 AND (c.name ILIKE $2 OR c.subject ILIKE $2) AND ($3 = '' OR c.status = $3)"
	args := []interface{}{accountID, search, c.QueryParam("status")}

	var total int
	if err := o.db.Get(&total, "SELECT COUNT(*) FROM email_campaigns c "+where, args...); err != nil {
		return o.fail(c, "counting", err)
	}

	campaigns := []ownCampaign{}
	if err := o.db.Select(&campaigns, "SELECT "+ownCampaignColumns+ownCampaignTables+where+
		" ORDER BY c.created_at DESC, c.id DESC LIMIT $4 OFFSET $5", append(args, perPage, (page-1)*perPage)...); err != nil {
		return o.fail(c, "listing", err)
	}

	if err := o.dress(accountID, campaigns); err != nil {
		return o.fail(c, "reading the lists of campaigns", err)
	}

	return o.book.page(c, campaigns, total, page, perPage)
}

func (o ownCampaigns) Get(c echo.Context, id int) error {
	campaign, err := o.load(middleware.GetAccountID(c), id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	return o.book.data(c, http.StatusOK, campaign)
}

// Recipients lists who a campaign went to and what became of each email.
func (o ownCampaigns) Recipients(c echo.Context, id int) error {
	page, perPage := pageOf(c)
	from := ` FROM email_campaign_recipients r JOIN email_campaigns c ON c.id = r.campaign_id
		LEFT JOIN email_subscribers s ON s.id = r.subscriber_id AND s.account_id = c.account_id
		WHERE c.id = $1 AND c.account_id = $2 AND ($3 = '' OR r.status = ANY(string_to_array($3, ',')))`
	args := []interface{}{id, middleware.GetAccountID(c), c.QueryParam("status")}

	var total int
	if err := o.db.Get(&total, "SELECT COUNT(*)"+from, args...); err != nil {
		return o.fail(c, "counting recipients", err)
	}

	people := []struct {
		ID        int64     `json:"id" db:"id"`
		Email     string    `json:"email" db:"email"`
		Name      string    `json:"name" db:"name"`
		Status    string    `json:"status" db:"status"`
		Reason    string    `json:"reason" db:"reason"`
		UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
	}{}
	if err := o.db.Select(&people, "SELECT r.id, r.email, COALESCE(s.name, '') AS name, r.status, r.reason, r.updated_at"+from+
		" ORDER BY r.updated_at DESC, r.id DESC LIMIT $4 OFFSET $5", append(args, perPage, (page-1)*perPage)...); err != nil {
		return o.fail(c, "reading recipients", err)
	}

	return o.book.page(c, people, total, page, perPage)
}

// Audience says how many people would get an email: everybody counts once, and
// those who unsubscribed don't count.
func (o ownCampaigns) Audience(c echo.Context) error {
	lists := []int{}
	for _, v := range strings.Split(c.QueryParam("lists"), ",") {
		if id, err := strconv.Atoi(v); err == nil {
			lists = append(lists, id)
		}
	}

	people, err := o.audience(o.db, middleware.GetAccountID(c), c.QueryParam("everyone") == "true", lists)
	if err != nil {
		return o.fail(c, "counting the audience", err)
	}

	return o.book.data(c, http.StatusOK, map[string]int{"people": people})
}

func (o ownCampaigns) audience(q sqlx.Queryer, accountID int, everyone bool, lists []int) (people int, err error) {
	err = sqlx.Get(q, &people, "SELECT COUNT(*)"+campaignAudience, accountID, everyone, pq.Array(lists))

	return people, err
}

// ============================================================
// Saving
// ============================================================

// campaignRequest leaves out what stays as it is.
type campaignRequest struct {
	Name       *string          `json:"name"`
	Subject    *string          `json:"subject"`
	Preheader  *string          `json:"preheader"`
	Kind       *string          `json:"content_type"`
	Body       *string          `json:"body"`
	ButtonText *string          `json:"button_text"`
	ButtonURL  *string          `json:"button_url"`
	Design     *json.RawMessage `json:"design"`
	SenderID   *int             `json:"sender_id"`
	ToEveryone *bool            `json:"to_everyone"`
	Lists      *[]int           `json:"lists"`
}

func (r campaignRequest) into(campaign *ownCampaign) error {
	for _, field := range []struct {
		from *string
		to   *string
	}{
		{r.Name, &campaign.Name}, {r.Subject, &campaign.Subject}, {r.Preheader, &campaign.Preheader},
		{r.ButtonText, &campaign.ButtonText}, {r.ButtonURL, &campaign.ButtonURL}, {r.Kind, &campaign.Kind},
	} {
		if field.from != nil {
			*field.to = strings.TrimSpace(*field.from)
		}
	}

	if r.Body != nil {
		// A page that changes without its design has no design any more
		campaign.Body, campaign.Design = *r.Body, nil
	}

	if design, err := readDesign(r.Design); err != nil {
		return err
	} else if design != nil {
		campaign.Design = design
	}

	if r.SenderID != nil {
		campaign.SenderID = r.SenderID
		if *r.SenderID == 0 {
			campaign.SenderID = nil
		}
	}

	if r.ToEveryone != nil {
		campaign.ToEveryone = *r.ToEveryone
	}

	if campaign.Name == "" || utf8.RuneCountInString(campaign.Name) > 200 {
		return automationMistake("Give the campaign a name of up to 200 characters")
	}

	return checkCampaignContent(campaign.campaignContent, false)
}

// readDesign takes what the drag-and-drop editor saved. Only the editor reads it.
func readDesign(raw *json.RawMessage) (*json.RawMessage, error) {
	if raw == nil || len(*raw) == 0 || string(*raw) == "null" {
		return nil, nil
	}

	if len(*raw) > campaignMaxDesign || (*raw)[0] != '{' {
		return nil, automationMistake("This design is too large. Use smaller or fewer pictures and blocks.")
	}

	return raw, nil
}

// designValue is the design as the database takes it.
func designValue(design *json.RawMessage) interface{} {
	if design == nil {
		return nil
	}

	return string(*design)
}

// Save creates a draft, or changes the one with this id.
func (o ownCampaigns) Save(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	var req campaignRequest
	if err := json.NewDecoder(c.Request().Body).Decode(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	tx, err := o.db.Beginx()
	if err != nil {
		return o.fail(c, "saving", err)
	}
	defer tx.Rollback()

	campaign := ownCampaign{campaignContent: campaignContent{Kind: "plain"}}
	status := http.StatusCreated

	if id != 0 {
		status = http.StatusOK

		if err := tx.Get(&campaign, `SELECT id, name, subject, preheader, content_type, body, design, button_text, button_url, sender_id,
				to_everyone, status FROM email_campaigns WHERE id = $1 AND account_id = $2 FOR UPDATE`, id, accountID); err != nil {
			return o.fail(c, "reading", err)
		}

		if campaign.Status != "draft" {
			return response.Error(c, http.StatusConflict, "Only drafts can be changed")
		}
	}

	if err := req.into(&campaign); err != nil {
		return o.fail(c, "saving", err)
	}

	values := []interface{}{accountID, campaign.Name, campaign.Subject, campaign.Preheader, campaign.Kind, campaign.Body, designValue(campaign.Design),
		campaign.ButtonText, campaign.ButtonURL, campaign.SenderID, campaign.ToEveryone}

	if id == 0 {
		err = tx.Get(&id, `INSERT INTO email_campaigns (account_id, name, subject, preheader, content_type, body, design, button_text, button_url,
			sender_id, to_everyone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`, values...)
	} else {
		_, err = tx.Exec(`UPDATE email_campaigns SET name = $2, subject = $3, preheader = $4, content_type = $5, body = $6, design = $7,
			button_text = $8, button_url = $9, sender_id = $10, to_everyone = $11, updated_at = NOW()
			WHERE id = $12 AND account_id = $1`, append(values, id)...)
	}

	if err != nil {
		return o.fail(c, "saving", err)
	}

	if req.Lists != nil {
		if err := saveCampaignLists(tx, accountID, id, *req.Lists); err != nil {
			return o.fail(c, "saving the lists", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return o.fail(c, "saving", err)
	}

	saved, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading a saved campaign", err)
	}

	return o.book.data(c, status, saved)
}

func saveCampaignLists(tx *sqlx.Tx, accountID, id int, lists []int) error {
	if _, err := tx.Exec("DELETE FROM email_campaign_lists WHERE campaign_id = $1", id); err != nil {
		return err
	}

	wanted := map[int]bool{}
	for _, list := range lists {
		wanted[list] = true
	}

	result, err := tx.Exec(`INSERT INTO email_campaign_lists (campaign_id, list_id)
		SELECT $1, id FROM email_lists WHERE account_id = $2 AND id = ANY($3)`, id, accountID, pq.Array(lists))
	if err != nil {
		return err
	}

	if n, _ := result.RowsAffected(); int(n) != len(wanted) {
		return errUnknownEmailList
	}

	return nil
}

func (o ownCampaigns) Delete(c echo.Context, id int) error {
	var status string
	err := o.db.Get(&status, `DELETE FROM email_campaigns WHERE id = $1 AND account_id = $2 AND status <> 'running' RETURNING status`,
		id, middleware.GetAccountID(c))

	if errors.Is(err, sql.ErrNoRows) {
		err = o.db.Get(&status, "SELECT status FROM email_campaigns WHERE id = $1 AND account_id = $2", id, middleware.GetAccountID(c))
		if err == nil {
			return response.Error(c, http.StatusConflict, "This campaign is sending. Stop it first.")
		}
	}

	if err != nil {
		return o.fail(c, "deleting", err)
	}

	return o.book.data(c, http.StatusOK, true)
}

// ============================================================
// Starting, pausing, stopping
// ============================================================

// The steps somebody can take. A finished or stopped campaign stays as it is.
var campaignSteps = map[string]map[string]bool{
	"draft":     {"running": true, "scheduled": true},
	"scheduled": {"running": true, "scheduled": true, "draft": true},
	"running":   {"paused": true, "cancelled": true},
	"paused":    {"running": true, "cancelled": true},
}

func (o ownCampaigns) SetStatus(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)

	var req struct {
		Status string     `json:"status"`
		SendAt *time.Time `json:"send_at"`
	}
	if err := json.NewDecoder(c.Request().Body).Decode(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	if err := o.step(accountID, id, req.Status, req.SendAt, time.Now()); err != nil {
		return o.fail(c, "changing the status", err)
	}

	campaign, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	return o.book.data(c, http.StatusOK, campaign)
}

// step moves a campaign to another status, if it may go there from where it is.
func (o ownCampaigns) step(accountID, id int, to string, sendAt *time.Time, now time.Time) error {
	tx, err := o.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var campaign ownCampaign
	if err := tx.Get(&campaign, `SELECT id, name, subject, preheader, content_type, body, button_text, button_url, sender_id, to_everyone, status, started_at
		FROM email_campaigns WHERE id = $1 AND account_id = $2 FOR UPDATE`, id, accountID); err != nil {
		return err
	}

	if !campaignSteps[campaign.Status][to] {
		return automationMistake(map[string]string{
			"running": "This campaign is sending already", "paused": "This campaign is paused", "scheduled": "This campaign is scheduled",
			"cancelled": "This campaign was stopped. Make a copy to send it again.",
			"finished":  "This campaign was sent already. Make a copy to send it again.",
		}[campaign.Status])
	}

	switch {
	case to == "scheduled":
		if sendAt == nil || sendAt.Before(now) {
			return automationMistake("Choose a time that is still to come")
		}

		if sendAt.After(now.Add(campaignLongestAhead)) {
			return automationMistake("Choose a time within the next year")
		}

		if _, err := o.ready(tx, accountID, campaign, *sendAt, now); err != nil {
			return err
		}

		_, err = tx.Exec("UPDATE email_campaigns SET status = 'scheduled', status_reason = '', send_at = $2, updated_at = NOW() WHERE id = $1", id, *sendAt)
	case to == "running" && campaign.StartedAt == nil:
		var lists []int
		if lists, err = o.ready(tx, accountID, campaign, now, now); err != nil {
			return err
		}

		if _, err = tx.Exec("INSERT INTO email_campaign_recipients (campaign_id, subscriber_id, email) SELECT $4, s.id, s.email"+
			campaignAudience+" ORDER BY s.id ON CONFLICT DO NOTHING", accountID, campaign.ToEveryone, pq.Array(lists), id); err != nil {
			return err
		}

		_, err = tx.Exec(`UPDATE email_campaigns SET status = 'running', status_reason = '', started_at = NOW(), updated_at = NOW() WHERE id = $1`, id)
	case to == "running":
		// Carries on where it paused: whoever has it doesn't get it again
		if _, err = automationSenderFor(tx, accountID, senderID(campaign.SenderID)); err != nil {
			return noCampaignSender(err)
		}

		var left int
		if left, err = o.emailsLeft(tx, accountID, now); err != nil {
			return err
		}

		if left == 0 {
			return automationMistake("Your plan’s emails for this month are used up. Carry on next month, or choose a larger plan.")
		}

		_, err = tx.Exec("UPDATE email_campaigns SET status = 'running', status_reason = '', retry_at = NULL, updated_at = NOW() WHERE id = $1", id)
	case to == "draft":
		_, err = tx.Exec("UPDATE email_campaigns SET status = 'draft', send_at = NULL, updated_at = NOW() WHERE id = $1", id)
	default:
		_, err = tx.Exec(`UPDATE email_campaigns SET status = $2, status_reason = '',
			finished_at = CASE WHEN $2 = 'cancelled' THEN NOW() END, updated_at = NOW() WHERE id = $1`, id, to)
	}

	if err != nil {
		return err
	}

	return tx.Commit()
}

func senderID(id *int) int {
	if id == nil {
		return 0
	}

	return *id
}

func noCampaignSender(err error) error {
	if errors.Is(err, errNoAutomationSender) {
		return automationMistake("Connect your own domain first, so your emails have an address to come from. You find it under Settings, Domains.")
	}

	return err
}

// emailsLeft is how many emails the plan has left this month, -1 for no limit.
func (o ownCampaigns) emailsLeft(q sqlx.Queryer, accountID int, now time.Time) (int, error) {
	limits, err := planLimits(q, accountID)
	if err != nil || limits.MonthlyEmails < 0 {
		return -1, err
	}

	used, err := planEmailsUsed(q, accountID, now)

	return max(limits.MonthlyEmails-used, 0), err
}

// ready says what still keeps a campaign from going out, and which lists it goes to.
func (o ownCampaigns) ready(tx *sqlx.Tx, accountID int, campaign ownCampaign, when, now time.Time) (lists []int, err error) {
	if err := checkCampaignContent(campaign.campaignContent, true); err != nil {
		return nil, err
	}

	if _, err := automationSenderFor(tx, accountID, senderID(campaign.SenderID)); err != nil {
		return nil, noCampaignSender(err)
	}

	lists = []int{}
	if err := tx.Select(&lists, "SELECT list_id FROM email_campaign_lists WHERE campaign_id = $1", campaign.ID); err != nil {
		return nil, err
	}

	if !campaign.ToEveryone && len(lists) == 0 {
		return nil, automationMistake("Choose who gets this email first")
	}

	people, err := o.audience(tx, accountID, campaign.ToEveryone, lists)
	if err != nil {
		return nil, err
	}

	if people == 0 {
		return nil, automationMistake("There is nobody to send to: the lists are empty, or everybody on them unsubscribed.")
	}

	left, err := o.emailsLeft(tx, accountID, now)
	if err != nil {
		return nil, err
	}

	// A campaign for another month has that month's emails
	if _, next := planMonth(now); left >= 0 && people > left && when.Before(next) {
		return nil, automationMistake(fmt.Sprintf("This goes to %d people, but your plan has %d emails left this month. Choose a smaller list or a larger plan.", people, left))
	}

	return lists, nil
}

// ============================================================
// Preview and test
// ============================================================

// show answers with an email as a subscriber called Asha gets it.
func (o ownCampaigns) show(accountID int, content campaignContent, sender *int) (map[string]string, error) {
	from, err := automationSenderFor(o.db, accountID, senderID(sender))
	if errors.Is(err, errNoAutomationSender) {
		err = o.db.Get(&from.FromName, "SELECT name FROM app_accounts WHERE id = $1", accountID)
	}

	if err != nil {
		return nil, err
	}

	subject, page, _ := newCampaignMail(content, from.FromName).to("Asha", "asha@example.com", "#")

	return map[string]string{"subject": subject, "html": page, "from_name": from.FromName, "from_email": from.FromEmail}, nil
}

// PreviewDraft shows an email that isn't saved yet.
func (o ownCampaigns) PreviewDraft(c echo.Context) error {
	var req struct {
		campaignContent
		SenderID *int `json:"sender_id"`
	}
	if err := json.NewDecoder(c.Request().Body).Decode(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	if err := checkCampaignContent(req.campaignContent, false); err != nil {
		return o.fail(c, "previewing", err)
	}

	mail, err := o.show(middleware.GetAccountID(c), req.campaignContent, req.SenderID)
	if err != nil {
		return o.fail(c, "previewing", err)
	}

	return o.book.data(c, http.StatusOK, mail)
}

func (o ownCampaigns) Preview(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)

	campaign, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	mail, err := o.show(accountID, campaign.campaignContent, campaign.SenderID)
	if err != nil {
		return o.fail(c, "previewing", err)
	}

	return o.book.data(c, http.StatusOK, mail)
}

// Test sends the email to a few addresses so somebody can look at it in their own inbox.
func (o ownCampaigns) Test(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)

	var req struct {
		Subscribers []string `json:"subscribers"`
	}
	if err := json.NewDecoder(c.Request().Body).Decode(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	to := []string{}
	for _, address := range req.Subscribers {
		address = strings.ToLower(strings.TrimSpace(address))
		if !emailRegex.MatchString(address) {
			return response.BadRequest(c, "Enter a complete email address")
		}

		to = append(to, address)
	}

	if len(to) == 0 || len(to) > campaignTestsAtOnce {
		return response.BadRequest(c, fmt.Sprintf("Send a test to 1 to %d addresses", campaignTestsAtOnce))
	}

	campaign, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	if err := checkCampaignContent(campaign.campaignContent, true); err != nil {
		return o.fail(c, "testing", err)
	}

	sender, err := automationSenderFor(o.db, accountID, senderID(campaign.SenderID))
	if err != nil {
		return o.fail(c, "testing", noCampaignSender(err))
	}

	key := o.sendGridKey()
	if key == "" {
		log.Print("[campaigns] No SendGrid key is set up, so nothing can be sent")
		return response.Error(c, http.StatusServiceUnavailable, "Emails can’t be sent at the moment. Please try again later.")
	}

	mail := newCampaignMail(campaign.campaignContent, sender.FromName)

	for _, address := range to {
		if err := o.takeTest(accountID, address, time.Now()); err != nil {
			return o.fail(c, "testing", err)
		}

		subject, page, text := mail.to("Asha", address, o.siteURL+"/api/unsubscribe/test")

		if _, err := sendgrid.NewClient(key).SendMail(sendgrid.MailRequest{
			To: address, From: sender.FromEmail, FromName: sender.FromName, Subject: "[Test] " + subject, HTML: page, Text: text,
		}); err != nil {
			log.Printf("[campaigns] Test of campaign %d: %v", id, err)

			if _, _, unknown := sendProblem(err); !unknown {
				if err := giveBackPlanEmail(o.db, accountID); err != nil {
					return o.fail(c, "testing", err)
				}
			}

			return response.Error(c, http.StatusBadGateway, "The test email couldn’t be sent. Please try again in a moment.")
		}
	}

	return o.book.data(c, http.StatusOK, true)
}

// takeTest counts one test email. Tests can go to any address, so there is a
// limit per day, and nobody who wants no emails from the account gets one.
func (o ownCampaigns) takeTest(accountID int, address string, now time.Time) error {
	tx, err := o.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Counts the plan's email first: that holds the account's row, so two tests at
	// the same moment are counted one after the other
	taken, err := takePlanEmail(tx, accountID, now)
	if err != nil {
		return err
	}

	if !taken {
		return automationMistake("Your plan’s emails for this month are used up")
	}

	var state struct {
		Tests   int  `db:"tests"`
		Refuses bool `db:"refuses"`
	}
	if err := tx.Get(&state, `SELECT (SELECT COUNT(*) FROM email_campaign_tests WHERE account_id = $1 AND created_at >= $3) AS tests,
		EXISTS (SELECT 1 FROM email_unsubscribes WHERE account_id = $1 AND email = $2)
			OR EXISTS (SELECT 1 FROM email_subscribers WHERE account_id = $1 AND email = $2 AND status IN ('unsubscribed', 'blocklisted'))
			OR EXISTS (SELECT 1 FROM app_suppression_list WHERE lower(email) = $2) AS refuses`,
		accountID, address, phoneSMSDayStart(now)); err != nil {
		return err
	}

	if state.Refuses {
		return automationMistake(address + " unsubscribed, so it gets no test either")
	}

	if state.Tests >= campaignTestsPerDay {
		return automationMistake(fmt.Sprintf("You can send %d test emails a day. Try again tomorrow.", campaignTestsPerDay))
	}

	if _, err := tx.Exec("INSERT INTO email_campaign_tests (account_id) VALUES ($1)", accountID); err != nil {
		return err
	}

	return tx.Commit()
}

// ============================================================
// For the dashboard
// ============================================================

// recent returns the account's latest campaigns and how many there are.
func (o ownCampaigns) recent(accountID, count int) (campaigns []ownCampaign, total, finished int, err error) {
	if err = o.db.QueryRow("SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'finished') FROM email_campaigns WHERE account_id = $1",
		accountID).Scan(&total, &finished); err != nil {
		return nil, 0, 0, err
	}

	campaigns = []ownCampaign{}
	if err = o.db.Select(&campaigns, "SELECT "+ownCampaignColumns+ownCampaignTables+
		"WHERE c.account_id = $1 ORDER BY c.created_at DESC, c.id DESC LIMIT $2", accountID, count); err != nil {
		return nil, 0, 0, err
	}

	return campaigns, total, finished, o.dress(accountID, campaigns)
}
