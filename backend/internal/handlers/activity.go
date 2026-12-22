package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/labstack/echo/v4"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// activityPeriod is the time a dashboard chart covers, cut into columns. Days
// begin at midnight in Nepal.
type activityPeriod struct {
	unit    string      // what one column stands for: day, week or month
	columns []time.Time // the first day of each column
	end     time.Time   // the day after the last one

	// The time it is compared with. For months that is the same dates a year
	// earlier: the current month is unfinished, and so must the other one be.
	previousStart, previousEnd time.Time
}

// newActivityPeriod returns false for a range the dashboard doesn't offer.
func newActivityPeriod(key string, now time.Time) (activityPeriod, bool) {
	today := phoneSMSDayStart(now)
	p := activityPeriod{unit: "day", end: today.AddDate(0, 0, 1)}

	switch key {
	case "7d", "30d", "12w":
		count, step := map[string]int{"7d": 7, "30d": 30, "12w": 12}[key], 1
		if key == "12w" {
			p.unit, step = "week", 7
		}

		for i := count; i > 0; i-- {
			p.columns = append(p.columns, p.end.AddDate(0, 0, -i*step))
		}

		p.previousStart, p.previousEnd = p.end.AddDate(0, 0, -2*count*step), p.columns[0]
	case "12m":
		p.unit = "month"
		month := time.Date(today.Year(), today.Month(), 1, 0, 0, 0, 0, nepalZone)

		for i := 11; i >= 0; i-- {
			p.columns = append(p.columns, month.AddDate(0, -i, 0))
		}

		p.previousStart, p.previousEnd = p.columns[0].AddDate(-1, 0, 0), p.end.AddDate(-1, 0, 0)
	default:
		return p, false
	}

	return p, true
}

// column is the index of the column a day falls in, or -1 outside the period.
func (p activityPeriod) column(day time.Time) int {
	if !day.Before(p.end) {
		return -1
	}

	return sort.Search(len(p.columns), func(i int) bool { return p.columns[i].After(day) }) - 1
}

func (p activityPeriod) isPrevious(day time.Time) bool {
	return !day.Before(p.previousStart) && day.Before(p.previousEnd)
}

type channelActivity struct {
	ID        string `json:"id"`
	Contacts  int    `json:"contacts"`
	Campaigns int    `json:"campaigns"`
	EverSent  bool   `json:"ever_sent"`

	// Within the period
	Sent         int   `json:"sent"`
	Delivered    *int  `json:"delivered"` // null when the channel has no delivery reports
	Failed       int   `json:"failed"`
	PreviousSent int   `json:"previous_sent"`
	Series       []int `json:"series"` // sent, per column

	// Its numbers couldn't be read, so they are missing, not zero
	Unavailable bool `json:"unavailable,omitempty"`
}

// add counts one day's messages where they belong.
func (a *channelActivity) add(p activityPeriod, day time.Time, sent, delivered, failed int) {
	if i := p.column(day); i >= 0 {
		a.Series[i] += sent
		a.Sent += sent
		a.Failed += failed

		if a.Delivered != nil {
			*a.Delivered += delivered
		}
	}

	if p.isPrevious(day) {
		a.PreviousSent += sent
	}
}

type activityCampaign struct {
	Channel     string     `json:"channel" db:"channel"`
	ID          int        `json:"id" db:"id"`
	Name        string     `json:"name" db:"name"`
	Status      string     `json:"status" db:"status"`
	Date        time.Time  `json:"date" db:"date"` // when it started, or was created
	ScheduledAt *time.Time `json:"scheduled_at" db:"scheduled_at"`
	Target      int        `json:"target" db:"target"`
	Sent        int        `json:"sent" db:"sent"`
	Delivered   *int       `json:"delivered" db:"delivered"`
	Failed      int        `json:"failed" db:"failed"`
}

// activityChannels maps the channels that keep a row per message to the start
// of their table names.
var activityChannels = []struct{ id, tables string }{
	{"sms", "sms"},
	{"whatsapp", "wa"},
	{"telegram", "telegram"},
	{"messenger", "messenger"},
	{"phone-sms", "phone_sms"},
}

const (
	activityRecentCount  = 6
	activityWaitingCount = 5
)

// GetActivity returns what the account sent over a period, channel by channel,
// for the charts of the dashboard. With ?channel= it returns that channel only
// and leaves out the campaign lists.
func (h *DashboardHandler) GetActivity(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.Unauthorized(c, "No account context")
	}

	key := c.QueryParam("range")
	if key == "" {
		key = "30d"
	}

	period, ok := newActivityPeriod(key, phoneSMSNow())
	if !ok {
		return response.BadRequest(c, "range must be 7d, 30d, 12w or 12m")
	}

	only := c.QueryParam("channel")

	// Email figures cover the whole platform, so only admins get them, as in GetStats
	role := middleware.GetUserRole(c)
	withEmail := role == "admin" || role == "superadmin"

	var (
		wg       sync.WaitGroup
		channels []*channelActivity
		emails   []activityCampaign
		recent   = []activityCampaign{}
		waiting  = []activityCampaign{}
		listErr  error
	)

	start := func(id string, load func(*channelActivity) error) {
		if only != "" && only != id {
			return
		}

		a := &channelActivity{ID: id, Series: make([]int, len(period.columns))}
		channels = append(channels, a)

		wg.Add(1)
		go func() {
			defer wg.Done()

			if err := load(a); err != nil {
				log.Printf("[dashboard] %s activity for account %d: %v", id, accountID, err)
				*a = channelActivity{ID: id, Series: make([]int, len(period.columns)), Unavailable: true}
			}
		}()
	}

	if withEmail {
		start("email", func(a *channelActivity) (err error) {
			emails, err = h.emailActivity(period, a)
			return err
		})
	}

	for _, ch := range activityChannels {
		start(ch.id, func(a *channelActivity) error { return h.messageActivity(ch.tables, accountID, period, a) })
	}

	if len(channels) == 0 {
		return response.BadRequest(c, "Unknown channel")
	}

	if only == "" {
		wg.Add(1)
		go func() {
			defer wg.Done()
			recent, waiting, listErr = h.activityCampaigns(accountID)
		}()
	}

	wg.Wait()

	failed := 0
	for _, a := range channels {
		if a.Unavailable {
			failed++
		}
	}

	if listErr != nil || failed == len(channels) {
		log.Printf("[dashboard] activity for account %d: %d of %d channels failed, campaigns: %v", accountID, failed, len(channels), listErr)
		return response.InternalError(c, "Failed to load activity")
	}

	if only == "" {
		recent, waiting = mergeEmailCampaigns(recent, waiting, emails)
	}

	columns := make([]string, len(period.columns))
	for i, day := range period.columns {
		columns[i] = day.Format(time.DateOnly)
	}

	return response.Success(c, map[string]interface{}{
		"range":    key,
		"unit":     period.unit,
		"columns":  columns,
		"channels": channels,
		"recent":   recent,
		"waiting":  waiting,
	})
}

// messageActivity counts the messages of one channel by the day they went out,
// or failed to. The table name comes from activityChannels, never from a request.
func (h *DashboardHandler) messageActivity(tables string, accountID int, p activityPeriod, a *channelActivity) error {
	a.Delivered = new(int)

	if err := h.db.Get(&a.Contacts, fmt.Sprintf(`SELECT COUNT(*) FROM %s_contacts WHERE account_id = $1`, tables), accountID); err != nil {
		return err
	}

	var totals struct {
		Campaigns int  `db:"campaigns"`
		EverSent  bool `db:"ever_sent"`
	}
	if err := h.db.Get(&totals, fmt.Sprintf(`
		SELECT COUNT(*) AS campaigns, COALESCE(BOOL_OR(sent_count > 0), false) AS ever_sent
		FROM %s_campaigns WHERE account_id = $1`, tables), accountID); err != nil {
		return err
	}

	a.Campaigns, a.EverSent = totals.Campaigns, totals.EverSent

	// A message counts as sent under the same rule as the campaign counters:
	// handed over, and not failed since.
	var days []struct {
		Day       time.Time `db:"day"`
		Sent      int       `db:"sent"`
		Delivered int       `db:"delivered"`
		Failed    int       `db:"failed"`
	}
	if err := h.db.Select(&days, fmt.Sprintf(`
		SELECT (COALESCE(m.submitted_at, m.failed_at) AT TIME ZONE 'Asia/Kathmandu')::date AS day,
		       COUNT(*) FILTER (WHERE m.status <> 'failed') AS sent,
		       COUNT(*) FILTER (WHERE m.status IN ('delivered', 'read')) AS delivered,
		       COUNT(*) FILTER (WHERE m.status = 'failed') AS failed
		FROM %[1]s_campaign_messages m
		JOIN %[1]s_campaigns c ON c.id = m.campaign_id
		WHERE c.account_id = $1 AND COALESCE(m.submitted_at, m.failed_at) >= $2
		GROUP BY 1`, tables), accountID, p.previousStart); err != nil {
		return err
	}

	for _, d := range days {
		day := time.Date(d.Day.Year(), d.Day.Month(), d.Day.Day(), 0, 0, 0, 0, nepalZone)
		a.add(p, day, d.Sent, d.Delivered, d.Failed)
	}

	return nil
}

// emailActivity reads the email campaigns. Listmonk keeps one count per
// campaign, so all of a campaign's emails fall on the day it started.
func (h *DashboardHandler) emailActivity(p activityPeriod, a *channelActivity) ([]activityCampaign, error) {
	get := func(path string, params map[string]string, into interface{}) error {
		data, status, err := h.lm.Get(path, params)
		if err != nil {
			return err
		}
		if status < 200 || status >= 300 {
			return fmt.Errorf("listmonk %s answered %d", path, status)
		}

		return json.Unmarshal(data, into)
	}

	var subscribers struct {
		Data struct {
			Total int `json:"total"`
		} `json:"data"`
	}
	if err := get("/subscribers", map[string]string{"page": "1", "per_page": "1"}, &subscribers); err != nil {
		return nil, err
	}

	var list struct {
		Data struct {
			Results []struct {
				ID        int        `json:"id"`
				Name      string     `json:"name"`
				Status    string     `json:"status"`
				CreatedAt time.Time  `json:"created_at"`
				StartedAt *time.Time `json:"started_at"`
				SendAt    *time.Time `json:"send_at"`
				ToSend    int        `json:"to_send"`
				Sent      int        `json:"sent"`
			} `json:"results"`
		} `json:"data"`
	}
	if err := get("/campaigns", map[string]string{
		"page": "1", "per_page": "all", "no_body": "true", "order_by": "created_at", "order": "DESC",
	}, &list); err != nil {
		return nil, err
	}

	a.Contacts, a.Campaigns = subscribers.Data.Total, len(list.Data.Results)
	campaigns := make([]activityCampaign, 0, len(list.Data.Results))

	for _, e := range list.Data.Results {
		date := e.CreatedAt
		if e.StartedAt != nil {
			date = *e.StartedAt
		}

		if e.Sent > 0 {
			a.EverSent = true
			a.add(p, phoneSMSDayStart(date), e.Sent, 0, 0)
		}

		campaigns = append(campaigns, activityCampaign{
			Channel: "email", ID: e.ID, Name: e.Name, Status: e.Status, Date: date,
			ScheduledAt: e.SendAt, Target: e.ToSend, Sent: e.Sent,
		})
	}

	return campaigns, nil
}

// activityCampaigns returns the account's latest campaigns across the channels,
// and apart from them the ones that haven't started: scheduled, then drafts.
func (h *DashboardHandler) activityCampaigns(accountID int) (recent, waiting []activityCampaign, err error) {
	parts := make([]string, len(activityChannels))
	for i, ch := range activityChannels {
		parts[i] = fmt.Sprintf(`
			SELECT '%s' AS channel, id, name, status, COALESCE(started_at, created_at) AS date, scheduled_at,
			       COALESCE(total_targets, 0) AS target, COALESCE(sent_count, 0) AS sent,
			       COALESCE(delivered_count, 0) AS delivered, COALESCE(failed_count, 0) AS failed
			FROM %s_campaigns WHERE account_id = $1`, ch.id, ch.tables)
	}

	all := strings.Join(parts, " UNION ALL ")
	recent, waiting = []activityCampaign{}, []activityCampaign{}

	if err = h.db.Select(&recent, fmt.Sprintf(`SELECT * FROM (%s) a WHERE status NOT IN ('scheduled', 'draft')
		ORDER BY date DESC, id DESC LIMIT %d`, all, activityRecentCount), accountID); err != nil {
		return nil, nil, err
	}

	err = h.db.Select(&waiting, fmt.Sprintf(`SELECT * FROM (%s) a WHERE status IN ('scheduled', 'draft')
		ORDER BY status = 'scheduled' DESC, scheduled_at, date DESC, id LIMIT %d`, all, activityWaitingCount), accountID)

	return recent, waiting, err
}

// mergeEmailCampaigns puts the email campaigns among the others, keeping each
// list in order and at its length.
func mergeEmailCampaigns(recent, waiting, emails []activityCampaign) ([]activityCampaign, []activityCampaign) {
	for _, e := range emails {
		if e.Status == "scheduled" || e.Status == "draft" {
			waiting = append(waiting, e)
		} else {
			recent = append(recent, e)
		}
	}

	sort.SliceStable(recent, func(i, j int) bool { return recent[i].Date.After(recent[j].Date) })
	sort.SliceStable(waiting, func(i, j int) bool {
		a, b := waiting[i], waiting[j]
		if a.Status != b.Status {
			return a.Status == "scheduled"
		}

		if a.Status == "scheduled" && a.ScheduledAt != nil && b.ScheduledAt != nil {
			return a.ScheduledAt.Before(*b.ScheduledAt)
		}

		return a.Date.After(b.Date)
	})

	return recent[:min(len(recent), activityRecentCount)], waiting[:min(len(waiting), activityWaitingCount)]
}
