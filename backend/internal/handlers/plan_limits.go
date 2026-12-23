package handlers

import (
	"encoding/json"
	"time"

	"github.com/jmoiron/sqlx"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
)

// planLimits returns what the account's plan includes. -1 means no limit. An
// account on an unknown plan gets the Free plan.
func planLimits(q sqlx.Queryer, accountID int) (middleware.PlanLimits, error) {
	free := middleware.PlanLimits{MaxSubscribers: 500, MonthlyEmails: 12000}

	var plan string
	if err := sqlx.Get(q, &plan, "SELECT plan FROM app_accounts WHERE id = $1", accountID); err != nil {
		return free, err
	}

	var raw []json.RawMessage
	if err := sqlx.Select(q, &raw, "SELECT value FROM app_account_settings WHERE key = 'plan_limits'"); err != nil {
		return free, err
	}

	var plans map[string]middleware.PlanLimits
	if len(raw) == 0 || json.Unmarshal(raw[0], &plans) != nil {
		return free, nil
	}

	if limits, ok := plans[plan]; ok {
		return limits, nil
	}

	if limits, ok := plans["Free"]; ok {
		return limits, nil
	}

	return free, nil
}

// planMonth is when the current month began in Nepal, and when the next one does.
func planMonth(now time.Time) (start, next time.Time) {
	n := now.In(nepalZone)
	start = time.Date(n.Year(), n.Month(), 1, 0, 0, 0, 0, nepalZone)

	return start, start.AddDate(0, 1, 0)
}

// takePlanEmail counts one email against the account's month. It says false,
// and counts nothing, when the plan's emails for the month are used up.
func takePlanEmail(tx *sqlx.Tx, accountID int, now time.Time) (bool, error) {
	limits, err := planLimits(tx, accountID)
	if err != nil {
		return false, err
	}

	month, _ := planMonth(now)

	result, err := tx.Exec(`
		UPDATE app_accounts SET
			monthly_email_count = CASE WHEN email_count_reset_at >= $2 THEN COALESCE(monthly_email_count, 0) + 1 ELSE 1 END,
			email_count_reset_at = CASE WHEN email_count_reset_at >= $2 THEN email_count_reset_at ELSE $4::timestamptz END
		WHERE id = $1 AND ($3 < 0 OR
			CASE WHEN email_count_reset_at >= $2 THEN COALESCE(monthly_email_count, 0) ELSE 0 END < $3)`,
		accountID, month, limits.MonthlyEmails, now)
	if err != nil {
		return false, err
	}

	taken, err := result.RowsAffected()

	return taken == 1, err
}

// giveBackPlanEmail undoes takePlanEmail for an email that didn't go out.
func giveBackPlanEmail(db *sqlx.DB, accountID int) error {
	_, err := db.Exec(`UPDATE app_accounts SET monthly_email_count = GREATEST(COALESCE(monthly_email_count, 0) - 1, 0) WHERE id = $1`, accountID)

	return err
}

// planEmailsUsed is how many emails the account has sent this month.
func planEmailsUsed(q sqlx.Queryer, accountID int, now time.Time) (int, error) {
	month, _ := planMonth(now)

	var used int
	err := sqlx.Get(q, &used, `
		SELECT CASE WHEN email_count_reset_at >= $2 THEN COALESCE(monthly_email_count, 0) ELSE 0 END
		FROM app_accounts WHERE id = $1`, accountID, month)

	return used, err
}
