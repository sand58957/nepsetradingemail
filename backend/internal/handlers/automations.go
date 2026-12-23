package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"
	"github.com/lib/pq"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
	"github.com/sandeep/nepsetradingemail/backend/internal/models"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// AutomationHandler manages the automations of the signed-in account. Every
// query names the account, so an id from another account is simply not found.
// AutomationRunner sends what is set up here.
type AutomationHandler struct {
	db *sqlx.DB
}

func NewAutomationHandler(db *sqlx.DB) *AutomationHandler {
	return &AutomationHandler{db: db}
}

const (
	automationTrigger     = "subscriber_added" // the only start there is
	automationMaxSteps    = 40
	automationMaxDelay    = 365 * 24 * 60 // minutes
	automationMaxSubject  = 200
	automationMaxBody     = 20000
	exitWhenOffList       = "no_longer_meets_entry"
	exitWhenAllEmailsSent = "all_emails_sent"
)

// automationTriggerConfig is what an automation starts from, as the screens send it.
type automationTriggerConfig struct {
	ListID       *int   `json:"list_id"`
	SenderID     *int   `json:"sender_id"`
	ExitCriteria string `json:"exit_criteria"`
}

// automationStepConfig is an email, or how a wait was typed in.
type automationStepConfig struct {
	Subject    string `json:"subject,omitempty"`
	Body       string `json:"body,omitempty"`
	ButtonText string `json:"button_text,omitempty"`
	ButtonURL  string `json:"button_url,omitempty"`
	DelayValue int    `json:"delay_value,omitempty"`
	DelayUnit  string `json:"delay_unit,omitempty"`
}

type automationStep struct {
	id     int
	kind   string
	config automationStepConfig
	delay  int
}

// automationMistake is something the person can put right themselves.
type automationMistake string

func (m automationMistake) Error() string { return string(m) }

func (h *AutomationHandler) fail(c echo.Context, doing string, err error) error {
	var mistake automationMistake
	if errors.As(err, &mistake) {
		return response.BadRequest(c, string(mistake))
	}

	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Automation not found")
	}

	log.Printf("[automations] %s: %v", doing, err)

	return response.InternalError(c, "Something went wrong. Please try again.")
}

// ============================================================
// Reading
// ============================================================

const automationColumns = `a.id, a.account_id, a.name, a.description, a.trigger_type, a.trigger_config, a.list_id, a.sender_id,
	a.leave_with_list, a.is_active, a.activated_at, a.created_at, a.updated_at,
	(SELECT COUNT(*) FROM app_automation_steps s WHERE s.automation_id = a.id AND s.step_type = 'send_email') AS email_count,
	(SELECT COUNT(*) FROM app_automation_runs r WHERE r.automation_id = a.id AND r.status = 'active') AS people_in_progress,
	(SELECT COUNT(*) FROM app_automation_logs g WHERE g.automation_id = a.id AND g.status = 'sent') AS emails_sent`

func (h *AutomationHandler) List(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	page, perPage := pageOf(c)

	var total int
	if err := h.db.Get(&total, "SELECT COUNT(*) FROM app_automations WHERE account_id = $1", accountID); err != nil {
		return h.fail(c, "counting", err)
	}

	automations := []models.Automation{}
	if err := h.db.Select(&automations, "SELECT "+automationColumns+` FROM app_automations a
		WHERE a.account_id = $1 ORDER BY a.created_at DESC, a.id DESC LIMIT $2 OFFSET $3`,
		accountID, perPage, (page-1)*perPage); err != nil {
		return h.fail(c, "listing", err)
	}

	return response.Paginated(c, automations, total, page, perPage)
}

func (h *AutomationHandler) load(accountID int, id string) (models.Automation, error) {
	var automation models.Automation
	if err := h.db.Get(&automation, "SELECT "+automationColumns+" FROM app_automations a WHERE a.id = $1 AND a.account_id = $2", id, accountID); err != nil {
		return automation, err
	}

	automation.Steps = []models.AutomationStep{}
	err := h.db.Select(&automation.Steps, "SELECT * FROM app_automation_steps WHERE automation_id = $1 ORDER BY step_order, id", automation.ID)

	return automation, err
}

func (h *AutomationHandler) Get(c echo.Context) error {
	id, err := validateParamID(c, "id")
	if id == "" {
		return err
	}

	automation, err := h.load(middleware.GetAccountID(c), id)
	if err != nil {
		return h.fail(c, "reading", err)
	}

	return response.Success(c, automation)
}

// Options is what the editor offers: the account's lists, the addresses it can
// send from, and how many emails its plan has left this month.
func (h *AutomationHandler) Options(c echo.Context) error {
	accountID := middleware.GetAccountID(c)

	_, _, _, lists, err := emailBook{h.db}.counts(accountID)
	if err != nil {
		return h.fail(c, "reading lists", err)
	}

	senders, err := automationSenders(h.db, accountID)
	if err != nil {
		return h.fail(c, "reading senders", err)
	}

	limits, err := planLimits(h.db, accountID)
	if err != nil {
		return h.fail(c, "reading the plan", err)
	}

	now := time.Now()

	used, err := planEmailsUsed(h.db, accountID, now)
	if err != nil {
		return h.fail(c, "reading the emails used", err)
	}

	_, renews := planMonth(now)

	return response.Success(c, map[string]interface{}{
		"lists":         lists,
		"senders":       senders,
		"monthly_limit": limits.MonthlyEmails,
		"monthly_used":  used,
		"renews_at":     renews,

		// An admin's list screens show the shared Listmonk lists, which automations don't watch
		"uses_shared_lists": isAdmin(c),
	})
}

// GetLogs lists what an automation did, newest first.
func (h *AutomationHandler) GetLogs(c echo.Context) error {
	id, err := validateParamID(c, "id")
	if id == "" {
		return err
	}

	accountID := middleware.GetAccountID(c)
	page, perPage := pageOf(c)

	from := ` FROM app_automation_logs g JOIN app_automations a ON a.id = g.automation_id
		LEFT JOIN email_subscribers s ON s.id = g.subscriber_id AND s.account_id = a.account_id
		WHERE g.automation_id = $1 AND a.account_id = $2`

	var total int
	if err := h.db.Get(&total, "SELECT COUNT(*)"+from, id, accountID); err != nil {
		return h.fail(c, "counting logs", err)
	}

	logs := []models.AutomationLog{}
	if err := h.db.Select(&logs, `SELECT g.id, g.automation_id, g.step_id, g.subscriber_id, g.status, g.details, g.created_at,
		COALESCE(s.email, '') AS email, COALESCE(s.name, '') AS name`+from+" ORDER BY g.created_at DESC, g.id DESC LIMIT $3 OFFSET $4",
		id, accountID, perPage, (page-1)*perPage); err != nil {
		return h.fail(c, "reading logs", err)
	}

	return response.Paginated(c, logs, total, page, perPage)
}

// Preview shows an email exactly as subscribers get it.
func (h *AutomationHandler) Preview(c echo.Context) error {
	accountID := middleware.GetAccountID(c)

	var req struct {
		automationStepConfig
		SenderID int `json:"sender_id"`
	}
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	if err := checkEmailStep(1, req.automationStepConfig, false); err != nil {
		return h.fail(c, "previewing", err)
	}

	sender, err := automationSenderFor(h.db, accountID, req.SenderID)
	if errors.Is(err, errNoAutomationSender) {
		err = h.db.Get(&sender.FromName, "SELECT name FROM app_accounts WHERE id = $1", accountID)
	}

	if err != nil {
		return h.fail(c, "reading the sender", err)
	}

	subject, html, _ := renderAutomationEmail(req.automationStepConfig, "Asha", sender.FromName, "#")

	return response.Success(c, map[string]string{"subject": subject, "html": html, "from_name": sender.FromName, "from_email": sender.FromEmail})
}

// ============================================================
// Saving
// ============================================================

// checkEmailStep says what is wrong with an email. Emails of a running
// automation have to be complete; a draft may still have gaps.
func checkEmailStep(number int, cfg automationStepConfig, complete bool) error {
	button, err := url.Parse(cfg.ButtonURL)

	switch {
	case complete && cfg.Subject == "":
		return automationMistake(fmt.Sprintf("Email %d needs a subject", number))
	case complete && cfg.Body == "":
		return automationMistake(fmt.Sprintf("Email %d needs a message", number))
	case utf8.RuneCountInString(cfg.Subject) > automationMaxSubject:
		return automationMistake(fmt.Sprintf("The subject of email %d is too long", number))
	case utf8.RuneCountInString(cfg.Body) > automationMaxBody:
		return automationMistake(fmt.Sprintf("The message of email %d is too long", number))
	case utf8.RuneCountInString(cfg.ButtonText) > 60:
		return automationMistake(fmt.Sprintf("The button of email %d is too long", number))
	case cfg.ButtonURL != "" && (err != nil || button.Host == "" || (button.Scheme != "http" && button.Scheme != "https")):
		return automationMistake(fmt.Sprintf("The button link of email %d must start with https://", number))
	case complete && (cfg.ButtonText == "") != (cfg.ButtonURL == ""):
		return automationMistake(fmt.Sprintf("The button of email %d needs both a text and a link", number))
	}

	return nil
}

// readAutomationSteps cleans up the steps of a request.
func readAutomationSteps(reqs []models.CreateAutomationStepReq, complete bool) ([]automationStep, error) {
	if len(reqs) > automationMaxSteps {
		return nil, automationMistake("An automation can have up to 20 emails")
	}

	steps := make([]automationStep, 0, len(reqs))
	emails := 0

	for _, req := range reqs {
		step := automationStep{id: req.ID, kind: req.StepType}

		if len(req.Config) > 0 {
			if err := json.Unmarshal(req.Config, &step.config); err != nil {
				return nil, automationMistake("One of the steps couldn't be read")
			}
		}

		cfg := &step.config

		switch step.kind {
		case "send_email":
			emails++
			*cfg = automationStepConfig{
				Subject:    strings.Join(strings.Fields(cfg.Subject), " "),
				Body:       strings.TrimSpace(strings.ReplaceAll(cfg.Body, "\r\n", "\n")),
				ButtonText: strings.TrimSpace(cfg.ButtonText),
				ButtonURL:  strings.TrimSpace(cfg.ButtonURL),
			}

			if err := checkEmailStep(emails, *cfg, complete); err != nil {
				return nil, err
			}
		case "wait":
			step.delay = req.DelayMinutes
			*cfg = automationStepConfig{DelayValue: cfg.DelayValue, DelayUnit: cfg.DelayUnit}

			if step.delay < 1 || step.delay > automationMaxDelay {
				return nil, automationMistake("A wait can be from 1 minute to 365 days")
			}
		default:
			return nil, automationMistake("One of the steps isn't an email or a wait")
		}

		steps = append(steps, step)
	}

	if complete && emails == 0 {
		return nil, automationMistake("Add at least one email")
	}

	return steps, nil
}

type automationInput struct {
	name, description string
	trigger           automationTriggerConfig
	steps             []automationStep
}

// readAutomation checks a request. Lists and senders must be the account's own.
func (h *AutomationHandler) readAutomation(accountID int, req models.CreateAutomationRequest, complete bool) (automationInput, error) {
	in := automationInput{name: strings.TrimSpace(req.Name), description: strings.TrimSpace(req.Description)}

	if in.name == "" || utf8.RuneCountInString(in.name) > 200 {
		return in, automationMistake("Give the automation a name of up to 200 characters")
	}

	if req.TriggerType != automationTrigger {
		return in, automationMistake("An automation can only start when someone joins a list")
	}

	if len(req.TriggerConfig) > 0 {
		if err := json.Unmarshal(req.TriggerConfig, &in.trigger); err != nil {
			return in, automationMistake("The start of the automation couldn't be read")
		}
	}

	if in.trigger.ExitCriteria != exitWhenOffList {
		in.trigger.ExitCriteria = exitWhenAllEmailsSent
	}

	if in.trigger.ListID != nil {
		if err := ownLists(h.db, accountID, []int{*in.trigger.ListID}); errors.Is(err, errUnknownEmailList) {
			return in, automationMistake("The list doesn't exist any more. Choose another one.")
		} else if err != nil {
			return in, err
		}
	}

	if in.trigger.SenderID != nil {
		if _, err := automationSenderFor(h.db, accountID, *in.trigger.SenderID); errors.Is(err, errNoAutomationSender) {
			return in, automationMistake("You can't send from this address any more. Choose another one.")
		} else if err != nil {
			return in, err
		}
	}

	var err error
	in.steps, err = readAutomationSteps(req.Steps, complete)

	return in, err
}

// saveSteps writes the steps in order. A step that was there before keeps its
// id: that id is how the runner knows who already got which email.
func saveSteps(tx *sqlx.Tx, automationID int, steps []automationStep) error {
	keep := make([]int, 0, len(steps))
	for _, step := range steps {
		keep = append(keep, step.id)
	}

	// People standing on a step that is going away go back to the one before it that
	// stays. An email they already got isn't sent again.
	if _, err := tx.Exec(`
		UPDATE app_automation_runs r SET last_step_id = p.id, last_order = COALESCE(p.step_order, 0)
		FROM app_automation_steps gone
		LEFT JOIN LATERAL (
			SELECT s.id, s.step_order FROM app_automation_steps s
			WHERE s.automation_id = $1 AND s.id = ANY($2) AND s.step_order < gone.step_order
			ORDER BY s.step_order DESC LIMIT 1) p ON true
		WHERE r.automation_id = $1 AND r.status = 'active' AND gone.id = r.last_step_id
			AND gone.automation_id = $1 AND gone.id <> ALL($2)`, automationID, pq.Array(keep)); err != nil {
		return err
	}

	if _, err := tx.Exec("DELETE FROM app_automation_steps WHERE automation_id = $1 AND id <> ALL($2)", automationID, pq.Array(keep)); err != nil {
		return err
	}

	for i, step := range steps {
		config, err := json.Marshal(step.config)
		if err != nil {
			return err
		}

		// Only a step of this automation, and of the same kind, can be the one from before
		result, err := tx.Exec(`UPDATE app_automation_steps SET step_order = $4, config = $5, delay_minutes = $6
			WHERE id = $1 AND automation_id = $2 AND step_type = $3`, step.id, automationID, step.kind, i+1, config, step.delay)
		if err != nil {
			return err
		}

		if n, _ := result.RowsAffected(); n == 1 {
			continue
		}

		if _, err := tx.Exec("DELETE FROM app_automation_steps WHERE id = $1 AND automation_id = $2", step.id, automationID); err != nil {
			return err
		}

		if _, err := tx.Exec(`INSERT INTO app_automation_steps (automation_id, step_order, step_type, config, delay_minutes)
			VALUES ($1, $2, $3, $4, $5)`, automationID, i+1, step.kind, config, step.delay); err != nil {
			return err
		}
	}

	return nil
}

func (h *AutomationHandler) Create(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	var req models.CreateAutomationRequest
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	in, err := h.readAutomation(accountID, req, false)
	if err != nil {
		return h.fail(c, "checking a new automation", err)
	}

	id, err := h.save(accountID, 0, in)
	if err != nil {
		return h.fail(c, "creating", err)
	}

	automation, err := h.load(accountID, strconv.Itoa(id))
	if err != nil {
		return h.fail(c, "reading a new automation", err)
	}

	return response.Created(c, automation)
}

// save creates an automation, or changes the one with this id. It never switches one on or off.
func (h *AutomationHandler) save(accountID, id int, in automationInput) (int, error) {
	trigger, err := json.Marshal(in.trigger)
	if err != nil {
		return 0, err
	}

	tx, err := h.db.Beginx()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	leave := in.trigger.ListID != nil && in.trigger.ExitCriteria == exitWhenOffList

	if id == 0 {
		err = tx.Get(&id, `INSERT INTO app_automations (account_id, name, description, trigger_type, trigger_config, list_id, sender_id, leave_with_list, is_active)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false) RETURNING id`,
			accountID, in.name, in.description, automationTrigger, trigger, in.trigger.ListID, in.trigger.SenderID, leave)
	} else {
		// People who joined a list before the automation started from it aren't new to it
		err = tx.Get(&id, `UPDATE app_automations SET name = $3, description = $4, trigger_type = $5, trigger_config = $6,
			activated_at = CASE WHEN is_active AND list_id IS DISTINCT FROM $7 THEN NOW() ELSE activated_at END,
			list_id = $7, sender_id = $8, leave_with_list = $9, updated_at = NOW()
			WHERE id = $1 AND account_id = $2 RETURNING id`,
			id, accountID, in.name, in.description, automationTrigger, trigger, in.trigger.ListID, in.trigger.SenderID, leave)
	}

	if err != nil {
		return 0, err
	}

	if err := saveSteps(tx, id, in.steps); err != nil {
		return 0, err
	}

	return id, tx.Commit()
}

func (h *AutomationHandler) Update(c echo.Context) error {
	id, err := validateParamID(c, "id")
	if id == "" {
		return err
	}

	accountID := middleware.GetAccountID(c)

	var req models.CreateAutomationRequest
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	before, err := h.load(accountID, id)
	if err != nil {
		return h.fail(c, "reading", err)
	}

	in, err := h.readAutomation(accountID, req, before.IsActive)
	if err != nil {
		return h.fail(c, "checking changes", err)
	}

	if _, err := h.save(accountID, before.ID, in); err != nil {
		return h.fail(c, "saving", err)
	}

	automation, err := h.load(accountID, id)
	if err != nil {
		return h.fail(c, "reading", err)
	}

	return response.Success(c, automation)
}

func (h *AutomationHandler) Delete(c echo.Context) error {
	id, err := validateParamID(c, "id")
	if id == "" {
		return err
	}

	result, err := h.db.Exec("DELETE FROM app_automations WHERE id = $1 AND account_id = $2", id, middleware.GetAccountID(c))
	if err != nil {
		return h.fail(c, "deleting", err)
	}

	if n, _ := result.RowsAffected(); n == 0 {
		return response.NotFound(c, "Automation not found")
	}

	return response.SuccessWithMessage(c, "Automation deleted", nil)
}

// ToggleStatus switches an automation on or off. It only goes on when it can
// really send. Off pauses the people in it; they carry on when it is back on.
func (h *AutomationHandler) ToggleStatus(c echo.Context) error {
	id, err := validateParamID(c, "id")
	if id == "" {
		return err
	}

	accountID := middleware.GetAccountID(c)

	automation, err := h.load(accountID, id)
	if err != nil {
		return h.fail(c, "reading", err)
	}

	if !automation.IsActive {
		if err := h.canStart(accountID, automation); err != nil {
			return h.fail(c, "checking before the start", err)
		}
	}

	// Only people who join from now on enter the automation
	if _, err := h.db.Exec(`UPDATE app_automations SET is_active = $3, updated_at = NOW(),
		activated_at = CASE WHEN $3 THEN NOW() ELSE activated_at END WHERE id = $1 AND account_id = $2`,
		id, accountID, !automation.IsActive); err != nil {
		return h.fail(c, "switching", err)
	}

	automation, err = h.load(accountID, id)
	if err != nil {
		return h.fail(c, "reading", err)
	}

	return response.Success(c, automation)
}

func (h *AutomationHandler) canStart(accountID int, automation models.Automation) error {
	req := models.CreateAutomationRequest{
		Name: automation.Name, TriggerType: automation.TriggerType, TriggerConfig: automation.TriggerConfig,
	}

	for _, step := range automation.Steps {
		req.Steps = append(req.Steps, models.CreateAutomationStepReq{
			ID: step.ID, StepType: step.StepType, Config: step.Config, DelayMinutes: step.DelayMinutes,
		})
	}

	if _, err := h.readAutomation(accountID, req, true); err != nil {
		return err
	}

	_, err := automationSenderFor(h.db, accountID, 0)
	if errors.Is(err, errNoAutomationSender) {
		return automationMistake("Connect a sending domain first, so your emails have an address to come from")
	}

	return err
}
