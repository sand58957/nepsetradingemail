package handlers

import (
	"database/sql"
	"errors"
	"log"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jmoiron/sqlx"

	"github.com/sandeep/nepsetradingemail/backend/internal/services/sendgrid"
)

// CampaignRunner sends the customers' email campaigns.
//
// Everybody a campaign goes to has a row in email_campaign_recipients from the
// moment it starts. The row says "sending" before the email goes out, so nobody
// gets the same campaign twice: if the server stops in the middle of one, that
// email is marked "unknown" and not repeated. A restart loses nothing else.
type CampaignRunner struct {
	*roundLoop

	own ownCampaigns
}

func NewCampaignRunner(db *sqlx.DB, envSendGridKey, siteURL string) *CampaignRunner {
	return &CampaignRunner{newRoundLoop("campaigns"), newOwnCampaigns(db, envSendGridKey, siteURL)}
}

const (
	campaignsAtOnce        = 5
	campaignEmailsAtOnce   = 4   // of one campaign
	campaignEmailsPerRound = 400 // of one campaign, so a big one doesn't hold up the others
	campaignMaxAttempts    = 5
)

// Run works until Shutdown.
func (r *CampaignRunner) Run(interval time.Duration) { r.repeat(interval, r.Round) }

type runningCampaign struct {
	ID        int `db:"id"`
	AccountID int `db:"account_id"`
}

// Round goes once over everything that is due. It says whether a campaign had
// more to do than fits in one round.
func (r *CampaignRunner) Round() (more bool) {
	db := r.own.db

	// Left behind by a server that stopped mid-send
	if _, err := db.Exec(`UPDATE email_campaign_recipients SET status = 'unknown', updated_at = NOW(),
			reason = 'The connection broke while sending, so we can’t tell if it arrived.'
		WHERE status = 'sending' AND updated_at < NOW() - INTERVAL '5 minutes'`); err != nil {
		log.Printf("[campaigns] Could not close interrupted sends: %v", err)
	}

	r.startScheduled(time.Now())

	var campaigns []runningCampaign
	if err := db.Select(&campaigns, `SELECT id, account_id FROM email_campaigns
		WHERE status = 'running' AND (retry_at IS NULL OR retry_at <= NOW()) ORDER BY started_at, id`); err != nil {
		log.Printf("[campaigns] Could not look for campaigns to send: %v", err)
		return false
	}

	var (
		wg   sync.WaitGroup
		rest atomic.Bool
		slot = make(chan struct{}, campaignsAtOnce)
	)

	for _, campaign := range campaigns {
		wg.Add(1)
		slot <- struct{}{}

		go func() {
			defer func() { <-slot; wg.Done() }()

			left, err := r.work(campaign)
			if err != nil {
				log.Printf("[campaigns] Campaign %d: %v", campaign.ID, err)
			}

			if left {
				rest.Store(true)
			}
		}()
	}

	wg.Wait()

	return rest.Load()
}

// startScheduled starts the campaigns whose time has come. One that can't go out
// any more, for example because its domain is gone, becomes a draft again and
// says why.
func (r *CampaignRunner) startScheduled(now time.Time) {
	var due []runningCampaign
	if err := r.own.db.Select(&due, "SELECT id, account_id FROM email_campaigns WHERE status = 'scheduled' AND send_at <= $1 ORDER BY send_at, id", now); err != nil {
		log.Printf("[campaigns] Could not look for scheduled campaigns: %v", err)
		return
	}

	for _, campaign := range due {
		err := r.own.step(campaign.AccountID, campaign.ID, "running", nil, now)
		if err == nil {
			continue
		}

		var mistake automationMistake
		if !errors.As(err, &mistake) {
			log.Printf("[campaigns] Could not start campaign %d: %v", campaign.ID, err)
			continue
		}

		if _, err := r.own.db.Exec(`UPDATE email_campaigns SET status = 'draft', status_reason = $2, updated_at = NOW()
			WHERE id = $1 AND status = 'scheduled'`, campaign.ID, string(mistake)); err != nil {
			log.Printf("[campaigns] Could not put campaign %d back: %v", campaign.ID, err)
		}
	}
}

// pause stops a campaign that can't go on by itself, and says why.
func (r *CampaignRunner) pause(id int, reason string) error {
	_, err := r.own.db.Exec(`UPDATE email_campaigns SET status = 'paused', status_reason = $2, updated_at = NOW()
		WHERE id = $1 AND status = 'running'`, id, reason)

	return err
}

// work sends one campaign's next emails, a few at the same time.
func (r *CampaignRunner) work(campaign runningCampaign) (more bool, err error) {
	db := r.own.db

	var content struct {
		campaignContent
		SenderID *int `db:"sender_id"`
	}
	if err := db.Get(&content, `SELECT subject, preheader, content_type, body, button_text, button_url, sender_id
		FROM email_campaigns WHERE id = $1`, campaign.ID); err != nil {
		return false, err
	}

	sender, err := automationSenderFor(db, campaign.AccountID, senderID(content.SenderID))
	if errors.Is(err, errNoAutomationSender) {
		return false, r.pause(campaign.ID, "The domain this campaign is sent from isn’t connected any more. Connect it again, then carry on.")
	}

	if err != nil {
		return false, err
	}

	key := r.own.sendGridKey()
	if key == "" {
		return false, nil
	}

	batch := &campaignBatch{r: r, campaign: campaign, key: key, sender: sender, mail: newCampaignMail(content.campaignContent, sender.FromName)}

	var wg sync.WaitGroup
	for range campaignEmailsAtOnce {
		wg.Add(1)

		go func() {
			defer wg.Done()
			batch.send()
		}()
	}

	wg.Wait()

	if batch.err != nil {
		return false, batch.err
	}

	if !batch.dry.Load() {
		return !r.stopping() && !batch.halt.Load(), nil
	}

	_, err = db.Exec(`UPDATE email_campaigns SET status = 'finished', finished_at = NOW(), updated_at = NOW()
		WHERE id = $1 AND status = 'running' AND NOT EXISTS (
			SELECT 1 FROM email_campaign_recipients WHERE campaign_id = $1 AND status IN ('waiting', 'sending'))`, campaign.ID)

	return false, err
}

// campaignBatch is one round's share of a campaign.
type campaignBatch struct {
	r        *CampaignRunner
	campaign runningCampaign
	key      string
	sender   automationSender
	mail     campaignMail

	taken     atomic.Int32
	dry, halt atomic.Bool // nobody is left for now; or something keeps the campaign from going on
	once      sync.Once
	err       error
}

func (b *campaignBatch) send() {
	for !b.r.stopping() && !b.dry.Load() && !b.halt.Load() && b.taken.Add(1) <= campaignEmailsPerRound {
		if err := b.next(); err != nil {
			b.halt.Store(true)
			b.once.Do(func() { b.err = err })

			return
		}
	}
}

type campaignRecipient struct {
	ID       int64  `db:"id"`
	Email    string `db:"email"`
	Name     string `db:"name"`
	Attempts int    `db:"attempts"`
	Token    string `db:"token"`
	Wants    bool   `db:"wants"`
}

// next sends the campaign to the next person who is due.
func (b *campaignBatch) next() error {
	tx, err := b.r.own.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var person campaignRecipient
	err = tx.Get(&person, `
		SELECT r.id, r.email, r.attempts, COALESCE(s.name, '') AS name, COALESCE(s.token::text, '') AS token,
			COALESCE(s.status = 'enabled', false) AND NOT EXISTS (SELECT 1 FROM app_suppression_list x WHERE lower(x.email) = r.email) AS wants
		FROM email_campaign_recipients r
		JOIN email_campaigns c ON c.id = r.campaign_id AND c.status = 'running' AND (c.retry_at IS NULL OR c.retry_at <= NOW())
		LEFT JOIN email_subscribers s ON s.id = r.subscriber_id AND s.account_id = c.account_id
		WHERE r.campaign_id = $1 AND r.status = 'waiting' AND r.next_at <= NOW()
		ORDER BY r.next_at, r.id LIMIT 1 FOR UPDATE OF r SKIP LOCKED`, b.campaign.ID)
	if errors.Is(err, sql.ErrNoRows) {
		b.dry.Store(true)
		return nil
	}

	if err != nil {
		return err
	}

	// Unsubscribed, or was deleted, after the campaign started
	if !person.Wants {
		if _, err := tx.Exec(`UPDATE email_campaign_recipients SET status = 'skipped', reason = 'No longer a subscriber.', updated_at = NOW()
			WHERE id = $1`, person.ID); err != nil {
			return err
		}

		return tx.Commit()
	}

	taken, err := takePlanEmail(tx, b.campaign.AccountID, time.Now())
	if err != nil {
		return err
	}

	if !taken {
		tx.Rollback()
		b.halt.Store(true)

		return b.r.pause(b.campaign.ID, "Your plan’s emails for this month are used up. Carry on next month, or choose a larger plan.")
	}

	if _, err := tx.Exec("UPDATE email_campaign_recipients SET status = 'sending', updated_at = NOW() WHERE id = $1", person.ID); err != nil {
		return err
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	return b.deliver(person)
}

// deliver hands one email over and writes down how it went.
func (b *campaignBatch) deliver(person campaignRecipient) error {
	unsubscribe := b.r.own.siteURL + "/api/unsubscribe/" + person.Token
	subject, page, text := b.mail.to(person.Name, person.Email, unsubscribe)

	_, sendErr := sendgrid.NewClient(b.key).SendMail(sendgrid.MailRequest{
		To: person.Email, From: b.sender.FromEmail, FromName: b.sender.FromName, Subject: subject, HTML: page, Text: text,
		Headers: map[string]string{
			"List-Unsubscribe":      "<" + unsubscribe + ">",
			"List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
		},
	})

	if sendErr == nil {
		return b.note(person.ID, "sent", "")
	}

	log.Printf("[campaigns] Campaign %d, recipient %d: %v", b.campaign.ID, person.ID, sendErr)

	again, ours, unknown := sendProblem(sendErr)
	if unknown {
		return b.note(person.ID, "unknown", "The connection broke while sending, so we can’t tell if it arrived.")
	}

	if err := giveBackPlanEmail(b.r.own.db, b.campaign.AccountID); err != nil {
		return err
	}

	if !again || (!ours && person.Attempts+1 >= campaignMaxAttempts) {
		return b.note(person.ID, "failed", "The email couldn’t be delivered to this address.")
	}

	// The problem is with the sending, not with this person, so the whole campaign
	// rests for a while: a key that stopped working needs longer than a busy moment
	b.halt.Store(true)

	rest, attempts, wait := 1, person.Attempts+1, 5<<person.Attempts
	if ours {
		rest, attempts, wait = 15, person.Attempts, 0
	}

	if _, err := b.r.own.db.Exec("UPDATE email_campaigns SET retry_at = NOW() + make_interval(mins => $2) WHERE id = $1", b.campaign.ID, rest); err != nil {
		return err
	}

	_, err := b.r.own.db.Exec(`UPDATE email_campaign_recipients SET status = 'waiting', attempts = $2,
		next_at = NOW() + make_interval(mins => $3), updated_at = NOW() WHERE id = $1`, person.ID, attempts, wait)

	return err
}

func (b *campaignBatch) note(id int64, status, reason string) error {
	_, err := b.r.own.db.Exec("UPDATE email_campaign_recipients SET status = $2, reason = $3, updated_at = NOW() WHERE id = $1", id, status, reason)

	return err
}
