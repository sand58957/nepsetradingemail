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

// column is the index of the column a time falls in, or -1 outside the period.
func (p activityPeriod) column(at time.Time) int {
	if !at.Before(p.end) {
		return -1
	}

	return sort.Search(len(p.columns), func(i int) bool { return p.columns[i].After(at) }) - 1
}

func (p activityPeriod) isPrevious(at time.Time) bool {
	return !at.Before(p.previousStart) && at.Before(p.previousEnd)
}

// weekHours counts messages by weekday, from Sunday, and hour of the day in Nepal.
type weekHours [7][24]int

func (w *weekHours) add(at time.Time, count int) { w[at.Weekday()][at.Hour()] += count }

// messageCounts is what became of the messages that went out in the same hour.
type messageCounts struct {
	Sent      int `db:"sent"`
	Delivered int `db:"delivered"` // read ones included
	Read      int `db:"read"`
	Failed    int `db:"failed"`
}

type channelActivity struct {
	ID        string `json:"id"`
	Contacts  int    `json:"contacts"`
	Campaigns int    `json:"campaigns"`
	EverSent  bool   `json:"ever_sent"`

	// Within the period
	Sent         int   `json:"sent"`
	Delivered    *int  `json:"delivered"` // null when the channel has no delivery reports
	Read         *int  `json:"read"`      // null when the channel has no read reports
	Failed       int   `json:"failed"`
	PreviousSent int   `json:"previous_sent"`
	Series       []int `json:"series"` // sent, per column

	// The same for what arrived and what was opened, null like their totals
	PreviousDelivered int   `json:"previous_delivered"`
	PreviousRead      int   `json:"previous_read"`
	DeliveredSeries   []int `json:"delivered_series"`
	ReadSeries        []int `json:"read_series"`

	// How many of today's contacts there were at the end of each column. Null
	// for email, whose subscribers are not ours to count by day.
	ContactSeries []int `json:"contact_series"`

	// Its numbers couldn't be read, so they are missing, not zero
	Unavailable bool `json:"unavailable,omitempty"`

	sentHours, readHours weekHours
}

// newChannelActivity prepares the lists the channel can fill.
func newChannelActivity(id string, p activityPeriod, hasDelivery, hasRead bool) *channelActivity {
	a := &channelActivity{ID: id, Series: make([]int, len(p.columns))}

	if hasDelivery {
		a.Delivered, a.DeliveredSeries = new(int), make([]int, len(p.columns))
	}
	if hasRead {
		a.Read, a.ReadSeries = new(int), make([]int, len(p.columns))
	}

	return a
}

// add counts the messages of one hour where they belong.
func (a *channelActivity) add(p activityPeriod, at time.Time, n messageCounts) {
	if i := p.column(at); i >= 0 {
		a.Series[i] += n.Sent
		a.Sent += n.Sent
		a.Failed += n.Failed
		a.sentHours.add(at, n.Sent)

		if a.Delivered != nil {
			a.DeliveredSeries[i] += n.Delivered
			*a.Delivered += n.Delivered
		}
		if a.Read != nil {
			a.ReadSeries[i] += n.Read
			*a.Read += n.Read
		}
	}

	if p.isPrevious(at) {
		a.PreviousSent += n.Sent
		a.PreviousDelivered += n.Delivered
		a.PreviousRead += n.Read
	}
}

// addContacts counts contacts that were added on one day. Those from before the
// period are there from its first column on.
func (a *channelActivity) addContacts(p activityPeriod, day time.Time, count int) {
	a.Contacts += count

	for i := max(p.column(day), 0); i < len(a.ContactSeries); i++ {
		a.ContactSeries[i] += count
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
var activityChannels = []struct {
	id, tables string
	hasRead    bool // tells when a message was opened
}{
	{"sms", "sms", false},
	{"whatsapp", "wa", true},
	{"telegram", "telegram", false},
	{"messenger", "messenger", false},
	{"phone-sms", "phone_sms", false},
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

	var (
		wg       sync.WaitGroup
		channels []*channelActivity
		emails   []activityCampaign
		recent   = []activityCampaign{}
		waiting  = []activityCampaign{}
		listErr  error
	)

	start := func(a *channelActivity, load func(*channelActivity) error) {
		id := a.ID
		if only != "" && only != id {
			return
		}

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

	// Admins see the emails of the whole platform, everybody else those of their
	// account, as in GetStats
	start(newChannelActivity("email", period, false, false), func(a *channelActivity) (err error) {
		if isAdmin(c) {
			emails, err = h.emailActivity(period, a)
		} else {
			emails, err = h.ownEmailActivity(accountID, period, a)
		}

		return err
	})

	for _, ch := range activityChannels {
		start(newChannelActivity(ch.id, period, true, ch.hasRead), func(a *channelActivity) error {
			return h.messageActivity(ch.tables, accountID, period, a)
		})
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

	var sentHours, readHours weekHours
	for _, a := range channels {
		for day := range sentHours {
			for hour := range sentHours[day] {
				sentHours[day][hour] += a.sentHours[day][hour]
				readHours[day][hour] += a.readHours[day][hour]
			}
		}
	}

	columns := make([]string, len(period.columns))
	for i, day := range period.columns {
		columns[i] = day.Format(time.DateOnly)
	}

	return response.Success(c, map[string]interface{}{
		"range":      key,
		"unit":       period.unit,
		"columns":    columns,
		"channels":   channels,
		"sent_hours": sentHours,
		"read_hours": readHours,
		"recent":     recent,
		"waiting":    waiting,
	})
}

// messageActivity counts the messages of one channel by the hour they went out,
// or failed to. The table name comes from activityChannels, never from a request.
func (h *DashboardHandler) messageActivity(tables string, accountID int, p activityPeriod, a *channelActivity) error {
	a.ContactSeries = make([]int, len(p.columns))

	var added []struct {
		Day   time.Time `db:"day"`
		Count int       `db:"count"`
	}
	if err := h.db.Select(&added, fmt.Sprintf(`
		SELECT (created_at AT TIME ZONE 'Asia/Kathmandu')::date AS day, COUNT(*) AS count
		FROM %s_contacts WHERE account_id = $1 GROUP BY 1`, tables), accountID); err != nil {
		return err
	}

	for _, d := range added {
		a.addContacts(p, inNepal(d.Day), d.Count)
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
	var hours []struct {
		At time.Time `db:"at"`
		messageCounts
	}
	if err := h.db.Select(&hours, fmt.Sprintf(`
		SELECT date_trunc('hour', COALESCE(m.submitted_at, m.failed_at) AT TIME ZONE 'Asia/Kathmandu') AS at,
		       COUNT(*) FILTER (WHERE m.status <> 'failed') AS sent,
		       COUNT(*) FILTER (WHERE m.status IN ('delivered', 'read')) AS delivered,
		       COUNT(*) FILTER (WHERE m.status = 'read') AS read,
		       COUNT(*) FILTER (WHERE m.status = 'failed') AS failed
		FROM %[1]s_campaign_messages m
		JOIN %[1]s_campaigns c ON c.id = m.campaign_id
		WHERE c.account_id = $1 AND COALESCE(m.submitted_at, m.failed_at) >= $2
		GROUP BY 1`, tables), accountID, p.previousStart); err != nil {
		return err
	}

	for _, d := range hours {
		a.add(p, inNepal(d.At), d.messageCounts)
	}

	if a.Read == nil {
		return nil
	}

	var opened []struct {
		At    time.Time `db:"at"`
		Count int       `db:"count"`
	}
	if err := h.db.Select(&opened, fmt.Sprintf(`
		SELECT date_trunc('hour', m.read_at AT TIME ZONE 'Asia/Kathmandu') AS at, COUNT(*) AS count
		FROM %[1]s_campaign_messages m
		JOIN %[1]s_campaigns c ON c.id = m.campaign_id
		WHERE c.account_id = $1 AND m.read_at >= $2 AND m.read_at < $3
		GROUP BY 1`, tables), accountID, p.columns[0], p.end); err != nil {
		return err
	}

	for _, d := range opened {
		a.readHours.add(inNepal(d.At), d.Count)
	}

	return nil
}

// inNepal puts back the zone of a day or hour the database worked out in Nepal
// time, which arrives without one.
func inNepal(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), t.Hour(), 0, 0, 0, nepalZone)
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
			a.add(p, date.In(nepalZone), messageCounts{Sent: e.Sent})
		}

		campaigns = append(campaigns, activityCampaign{
			Channel: "email", ID: e.ID, Name: e.Name, Status: e.Status, Date: date,
			ScheduledAt: e.SendAt, Target: e.ToSend, Sent: e.Sent,
		})
	}

	return campaigns, nil
}

// ownEmailSends are the emails of one account ($1) and when each went out or failed
const ownEmailSends = `
	SELECT r.updated_at AS at, r.status FROM email_campaign_recipients r JOIN email_campaigns c ON c.id = r.campaign_id
	WHERE c.account_id = $1 AND r.status IN ('sent', 'failed')
	UNION ALL
	SELECT g.created_at, g.status FROM app_automation_logs g JOIN app_automations t ON t.id = g.automation_id
	WHERE t.account_id = $1 AND g.status IN ('sent', 'failed')`

// ownEmailActivity counts the emails of one account: its campaigns, and what its
// automations sent.
func (h *DashboardHandler) ownEmailActivity(accountID int, p activityPeriod, a *channelActivity) ([]activityCampaign, error) {
	a.ContactSeries = make([]int, len(p.columns))

	var added []struct {
		Day   time.Time `db:"day"`
		Count int       `db:"count"`
	}
	if err := h.db.Select(&added, `SELECT (created_at AT TIME ZONE 'Asia/Kathmandu')::date AS day, COUNT(*) AS count
		FROM email_subscribers WHERE account_id = $1 GROUP BY 1`, accountID); err != nil {
		return nil, err
	}

	for _, d := range added {
		a.addContacts(p, inNepal(d.Day), d.Count)
	}

	if err := h.db.Get(&a.EverSent, "SELECT EXISTS (SELECT 1 FROM ("+ownEmailSends+") s WHERE status = 'sent')", accountID); err != nil {
		return nil, err
	}

	var hours []struct {
		At time.Time `db:"at"`
		messageCounts
	}
	if err := h.db.Select(&hours, `SELECT date_trunc('hour', at AT TIME ZONE 'Asia/Kathmandu') AS at,
			COUNT(*) FILTER (WHERE status = 'sent') AS sent, COUNT(*) FILTER (WHERE status = 'failed') AS failed
		FROM (`+ownEmailSends+`) s WHERE at >= $2 GROUP BY 1`, accountID, p.previousStart); err != nil {
		return nil, err
	}

	for _, d := range hours {
		a.add(p, inNepal(d.At), d.messageCounts)
	}

	campaigns := []activityCampaign{}
	err := h.db.Select(&campaigns, `SELECT 'email' AS channel, c.id, c.name, c.status, COALESCE(c.started_at, c.created_at) AS date,
			c.send_at AS scheduled_at, n.to_send AS target, n.sent, n.failed`+ownCampaignTables+`
		WHERE c.account_id = $1 ORDER BY c.status IN ('scheduled', 'draft') DESC, date DESC LIMIT 50`, accountID)
	if err != nil {
		return nil, err
	}

	err = h.db.Get(&a.Campaigns, "SELECT COUNT(*) FROM email_campaigns WHERE account_id = $1", accountID)

	return campaigns, err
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
