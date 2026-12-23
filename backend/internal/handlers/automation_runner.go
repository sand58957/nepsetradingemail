package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/jmoiron/sqlx"

	"github.com/sandeep/nepsetradingemail/backend/internal/services/sendgrid"
)

// AutomationRunner sends the emails of automations that are switched on.
//
// Every round it lets new subscribers in, then takes each person one step
// further when their time has come. Where everybody is lives in
// app_automation_runs, so a restart loses nothing. The step is written down
// before the email goes out, so nobody gets the same email twice: if the server
// stops in the middle of one, that email is marked "unknown" and not repeated.
type AutomationRunner struct {
	*roundLoop

	db          *sqlx.DB
	sendGridKey func() string
	siteURL     string
}

func NewAutomationRunner(db *sqlx.DB, envSendGridKey, siteURL string) *AutomationRunner {
	return &AutomationRunner{
		roundLoop:   newRoundLoop("automations"),
		db:          db,
		sendGridKey: func() string { return GetCurrentSendGridKey(db, envSendGridKey) },
		siteURL:     strings.TrimRight(siteURL, "/"),
	}
}

const (
	automationAccountsAtOnce = 5
	automationStepsPerRound  = 200 // per account, so one big list doesn't hold up the others
	automationMaxAttempts    = 5
)

// Run works until Shutdown.
func (r *AutomationRunner) Run(interval time.Duration) { r.repeat(interval, r.Round) }

// Round goes once over everything that is due. It says whether an account had
// more to do than fits in one round.
func (r *AutomationRunner) Round() (more bool) {
	// Left behind by a server that stopped mid-send
	if _, err := r.db.Exec(`UPDATE app_automation_logs SET status = 'unknown' WHERE status = 'sending' AND created_at < NOW() - INTERVAL '5 minutes'`); err != nil {
		log.Printf("[automations] Could not close interrupted sends: %v", err)
	}

	if err := r.letIn(); err != nil {
		log.Printf("[automations] Could not let new subscribers in: %v", err)
	}

	var accounts []int
	if err := r.db.Select(&accounts, `SELECT DISTINCT r.account_id FROM app_automation_runs r
		JOIN app_automations a ON a.id = r.automation_id AND a.is_active
		WHERE r.status = 'active' AND r.next_at <= NOW()`); err != nil {
		log.Printf("[automations] Could not look for emails to send: %v", err)
		return false
	}

	var (
		wg   sync.WaitGroup
		mu   sync.Mutex
		slot = make(chan struct{}, automationAccountsAtOnce)
	)

	for _, accountID := range accounts {
		wg.Add(1)
		slot <- struct{}{}

		go func() {
			defer func() { <-slot; wg.Done() }()

			if r.workThrough(accountID) {
				mu.Lock()
				more = true
				mu.Unlock()
			}
		}()
	}

	wg.Wait()

	return more
}

// letIn starts the automation for everybody who joined since it was switched on
// and isn't in it yet.
func (r *AutomationRunner) letIn() error {
	_, err := r.db.Exec(`
		INSERT INTO app_automation_runs (automation_id, account_id, subscriber_id)
		SELECT a.id, a.account_id, s.id
		FROM app_automations a
		JOIN email_subscribers s ON s.account_id = a.account_id AND s.status = 'enabled'
		WHERE a.is_active AND a.trigger_type = 'subscriber_added'
			AND ((a.list_id IS NULL AND s.created_at >= a.activated_at)
				OR EXISTS (SELECT 1 FROM email_list_members m
					WHERE m.list_id = a.list_id AND m.subscriber_id = s.id AND m.added_at >= a.activated_at))
			AND NOT EXISTS (SELECT 1 FROM app_automation_runs r WHERE r.automation_id = a.id AND r.subscriber_id = s.id)
		ON CONFLICT DO NOTHING`)

	return err
}

func (r *AutomationRunner) workThrough(accountID int) (more bool) {
	for range automationStepsPerRound {
		if r.stopping() {
			return false
		}

		moved, err := r.step(accountID)
		if err != nil {
			log.Printf("[automations] Account %d: %v", accountID, err)
			return false
		}

		if !moved {
			return false
		}
	}

	return true
}

type automationRun struct {
	ID            int64         `db:"id"`
	AutomationID  int           `db:"automation_id"`
	SubscriberID  int           `db:"subscriber_id"`
	LastStepID    sql.NullInt64 `db:"last_step_id"`
	LastOrder     int           `db:"last_order"`
	Attempts      int           `db:"attempts"`
	ListID        sql.NullInt64 `db:"list_id"`
	SenderID      sql.NullInt64 `db:"sender_id"`
	LeaveWithList bool          `db:"leave_with_list"`
	Email         string        `db:"email"`
	Name          string        `db:"name"`
	Status        string        `db:"status"`
	Token         string        `db:"token"`
}

// step takes the account's next due person one step further. False means there
// is nothing more to do for the account now: nobody is due, or it can't send.
func (r *AutomationRunner) step(accountID int) (moved bool, err error) {
	tx, err := r.db.Beginx()
	if err != nil {
		return false, err
	}
	defer tx.Rollback()

	var run automationRun
	err = tx.Get(&run, `
		SELECT r.id, r.automation_id, r.subscriber_id, r.last_step_id, r.last_order, r.attempts,
			a.list_id, a.sender_id, a.leave_with_list, s.email, s.name, s.status, s.token
		FROM app_automation_runs r
		JOIN app_automations a ON a.id = r.automation_id AND a.is_active
		JOIN email_subscribers s ON s.id = r.subscriber_id AND s.account_id = r.account_id
		WHERE r.account_id = $1 AND r.status = 'active' AND r.next_at <= NOW()
		ORDER BY r.next_at, r.id LIMIT 1 FOR UPDATE OF r SKIP LOCKED`, accountID)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}

	if err != nil {
		return false, err
	}

	stays, err := r.stillIn(tx, run)
	if err != nil {
		return false, err
	}

	if !stays {
		return true, finishRun(tx, run.ID, "left")
	}

	// The step after the last one. If that one was taken out of the automation, its place still counts.
	var next struct {
		ID     int             `db:"id"`
		Order  int             `db:"step_order"`
		Kind   string          `db:"step_type"`
		Config json.RawMessage `db:"config"`
		Delay  int             `db:"delay_minutes"`
	}
	err = tx.Get(&next, `SELECT id, step_order, step_type, config, delay_minutes FROM app_automation_steps
		WHERE automation_id = $1 AND step_order > COALESCE(
			(SELECT step_order FROM app_automation_steps WHERE id = $2 AND automation_id = $1), $3)
		ORDER BY step_order, id LIMIT 1`, run.AutomationID, run.LastStepID, run.LastOrder)
	if errors.Is(err, sql.ErrNoRows) {
		return true, finishRun(tx, run.ID, "finished")
	}

	if err != nil {
		return false, err
	}

	if _, err := tx.Exec(`UPDATE app_automation_runs SET last_step_id = $2, last_order = $3,
		next_at = NOW() + make_interval(mins => $4), updated_at = NOW() WHERE id = $1`, run.ID, next.ID, next.Order, next.Delay); err != nil {
		return false, err
	}

	if next.Kind != "send_email" {
		return true, tx.Commit()
	}

	var cfg automationStepConfig
	if err := json.Unmarshal(next.Config, &cfg); err != nil {
		return false, err
	}

	details, err := json.Marshal(map[string]string{"subject": cfg.Subject})
	if err != nil {
		return false, err
	}

	var logID int
	err = tx.Get(&logID, `INSERT INTO app_automation_logs (automation_id, step_id, subscriber_id, run_id, status, details)
		VALUES ($1, $2, $3, $4, 'sending', $5)
		ON CONFLICT (run_id, step_id) DO UPDATE SET status = 'sending', details = EXCLUDED.details, created_at = NOW()
			WHERE app_automation_logs.status = 'waiting'
		RETURNING id`, run.AutomationID, next.ID, run.SubscriberID, run.ID, details)
	if errors.Is(err, sql.ErrNoRows) {
		// This person already got this email
		return true, tx.Commit()
	}

	if err != nil {
		return false, err
	}

	// Without a sender, a key or emails left in the plan, everybody keeps their place and waits
	sender, err := automationSenderFor(tx, accountID, int(run.SenderID.Int64))
	if errors.Is(err, errNoAutomationSender) {
		tx.Rollback()

		// The account's other automations may have a sender
		_, err := r.db.Exec(`UPDATE app_automation_runs SET next_at = NOW() + INTERVAL '5 minutes'
			WHERE automation_id = $1 AND status = 'active' AND next_at <= NOW()`, run.AutomationID)

		return true, err
	}

	if err != nil {
		return false, err
	}

	key := r.sendGridKey()
	if key == "" {
		return false, nil
	}

	taken, err := takePlanEmail(tx, accountID, time.Now())
	if err != nil || !taken {
		return false, err
	}

	if err := tx.Commit(); err != nil {
		return false, err
	}

	return r.send(accountID, run, logID, key, sender, cfg)
}

// stillIn says whether a person should get more of the automation.
func (r *AutomationRunner) stillIn(tx *sqlx.Tx, run automationRun) (bool, error) {
	if run.Status != "enabled" {
		return false, nil
	}

	var stays bool
	err := tx.Get(&stays, `SELECT NOT EXISTS (SELECT 1 FROM app_suppression_list WHERE lower(email) = $1)
		AND (NOT $2 OR EXISTS (SELECT 1 FROM email_list_members WHERE list_id = $3 AND subscriber_id = $4))`,
		run.Email, run.LeaveWithList && run.ListID.Valid, run.ListID, run.SubscriberID)

	return stays, err
}

func finishRun(tx *sqlx.Tx, runID int64, status string) error {
	if _, err := tx.Exec("UPDATE app_automation_runs SET status = $2, updated_at = NOW() WHERE id = $1", runID, status); err != nil {
		return err
	}

	return tx.Commit()
}

// send hands one email over and writes down how it went.
func (r *AutomationRunner) send(accountID int, run automationRun, logID int, key string, sender automationSender, cfg automationStepConfig) (moved bool, err error) {
	unsubscribe := r.siteURL + "/api/unsubscribe/" + run.Token
	subject, html, text := renderAutomationEmail(cfg, run.Name, sender.FromName, unsubscribe)

	_, sendErr := sendgrid.NewClient(key).SendMail(sendgrid.MailRequest{
		To: run.Email, From: sender.FromEmail, FromName: sender.FromName, Subject: subject, HTML: html, Text: text,
		Headers: map[string]string{
			"List-Unsubscribe":      "<" + unsubscribe + ">",
			"List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
		},
	})

	if sendErr == nil {
		_, err := r.db.Exec("UPDATE app_automation_logs SET status = 'sent', created_at = NOW() WHERE id = $1", logID)
		if err == nil && run.Attempts > 0 {
			_, err = r.db.Exec("UPDATE app_automation_runs SET attempts = 0 WHERE id = $1", run.ID)
		}

		return true, err
	}

	log.Printf("[automations] Automation %d, run %d: %v", run.AutomationID, run.ID, sendErr)

	again, ours, unknown := sendProblem(sendErr)
	if unknown {
		return true, r.note(logID, "unknown", "The connection broke while sending, so we can't tell if it arrived.")
	}

	if err := giveBackPlanEmail(r.db, accountID); err != nil {
		return false, err
	}

	if again && (ours || run.Attempts+1 < automationMaxAttempts) {
		wait, attempts := 5<<run.Attempts, run.Attempts+1
		if ours {
			wait, attempts = 30, run.Attempts
		}

		if err := r.note(logID, "waiting", "The email couldn't be sent yet. We'll try again."); err != nil {
			return false, err
		}

		// Back to the step before, so this email is the next one again. Nobody
		// else in the account can send either while the problem is on our side.
		_, err := r.db.Exec(`UPDATE app_automation_runs SET last_step_id = $2, last_order = $3, attempts = $4,
			next_at = NOW() + make_interval(mins => $5), updated_at = NOW() WHERE id = $1`,
			run.ID, run.LastStepID, run.LastOrder, attempts, wait)

		return !ours, err
	}

	if err := r.note(logID, "failed", "The email couldn't be delivered to this address."); err != nil {
		return false, err
	}

	_, err = r.db.Exec("UPDATE app_automation_runs SET status = 'left', updated_at = NOW() WHERE id = $1", run.ID)

	return true, err
}

func (r *AutomationRunner) note(logID int, status, reason string) error {
	_, err := r.db.Exec(`UPDATE app_automation_logs SET status = $2, details = details || jsonb_build_object('reason', $3::text), created_at = NOW()
		WHERE id = $1`, logID, status, reason)

	return err
}

// sendProblem says whether an email can be tried again, and whether the cause is
// our own SendGrid account. When the connection breaks after the email was
// handed over, nobody knows if it went out, so it isn't repeated.
func sendProblem(err error) (again, ours, unknown bool) {
	var refused *sendgrid.MailError
	if errors.As(err, &refused) {
		ours = refused.StatusCode == http.StatusUnauthorized || refused.StatusCode == http.StatusForbidden

		return ours || refused.StatusCode == http.StatusTooManyRequests || refused.StatusCode >= 500, ours, false
	}

	var network *net.OpError

	neverReached := errors.As(err, &network) && network.Op == "dial"

	return neverReached, false, !neverReached
}
