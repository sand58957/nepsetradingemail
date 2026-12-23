package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// ownTemplates holds the email designs one account saved to use again. Admins
// work with the shared Listmonk templates instead.
type ownTemplates struct {
	db *sqlx.DB
}

const ownTemplatesMax = 100

type ownTemplate struct {
	ID        int              `json:"id" db:"id"`
	Name      string           `json:"name" db:"name"`
	Type      string           `json:"type" db:"-"`
	Subject   string           `json:"subject" db:"subject"`
	Body      string           `json:"body" db:"body"`
	Design    *json.RawMessage `json:"design,omitempty" db:"design"`
	IsDefault bool             `json:"is_default" db:"-"`
	CreatedAt time.Time        `json:"created_at" db:"created_at"`
	UpdatedAt time.Time        `json:"updated_at" db:"updated_at"`
}

func (o ownTemplates) data(c echo.Context, status int, data interface{}) error {
	return emailBook{o.db}.data(c, status, data)
}

func (o ownTemplates) fail(c echo.Context, doing string, err error) error {
	var mistake automationMistake
	if errors.As(err, &mistake) {
		return response.BadRequest(c, string(mistake))
	}

	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Template not found")
	}

	log.Printf("[templates] %s: %v", doing, err)

	return response.InternalError(c, "Something went wrong. Please try again.")
}

func (o ownTemplates) load(accountID, id int) (ownTemplate, error) {
	template := ownTemplate{Type: "html"}
	err := o.db.Get(&template, "SELECT id, name, subject, body, design, created_at, updated_at FROM email_templates WHERE id = $1 AND account_id = $2", id, accountID)

	return template, err
}

func (o ownTemplates) List(c echo.Context) error {
	templates := []ownTemplate{}
	if err := o.db.Select(&templates, `SELECT id, name, subject, body, created_at, updated_at FROM email_templates
		WHERE account_id = $1 ORDER BY updated_at DESC, id DESC LIMIT $2`, middleware.GetAccountID(c), ownTemplatesMax); err != nil {
		return o.fail(c, "listing", err)
	}

	for i := range templates {
		templates[i].Type = "html"
	}

	return o.data(c, http.StatusOK, templates)
}

func (o ownTemplates) Get(c echo.Context, id int) error {
	template, err := o.load(middleware.GetAccountID(c), id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	return o.data(c, http.StatusOK, template)
}

// Save creates a template, or changes the one with this id. What the request
// leaves out stays as it is.
func (o ownTemplates) Save(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	var req struct {
		Name    *string          `json:"name"`
		Subject *string          `json:"subject"`
		Body    *string          `json:"body"`
		Design  *json.RawMessage `json:"design"`
	}
	if err := json.NewDecoder(c.Request().Body).Decode(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	var (
		template ownTemplate
		err      error
		status   = http.StatusCreated
	)

	if id != 0 {
		status = http.StatusOK

		if template, err = o.load(accountID, id); err != nil {
			return o.fail(c, "reading", err)
		}
	}

	if req.Name != nil {
		template.Name = strings.TrimSpace(*req.Name)
	}

	if req.Subject != nil {
		template.Subject = strings.TrimSpace(*req.Subject)
	}

	if req.Body != nil {
		template.Body, template.Design = *req.Body, nil
	}

	design, err := readDesign(req.Design)
	if err != nil {
		return o.fail(c, "saving", err)
	}

	if design != nil {
		template.Design = design
	}

	if template.Name == "" || utf8.RuneCountInString(template.Name) > 200 {
		return response.BadRequest(c, "Give the template a name of up to 200 characters")
	}

	if err := checkCampaignContent(campaignContent{Kind: "html", Subject: template.Subject, Body: template.Body}, false); err != nil {
		return o.fail(c, "saving", err)
	}

	if id == 0 {
		err = o.db.Get(&id, `INSERT INTO email_templates (account_id, name, subject, body, design)
			SELECT $1, $2, $3, $4, $5 WHERE (SELECT COUNT(*) FROM email_templates WHERE account_id = $1) < $6 RETURNING id`,
			accountID, template.Name, template.Subject, template.Body, designValue(template.Design), ownTemplatesMax)
		if errors.Is(err, sql.ErrNoRows) {
			err = automationMistake("You have 100 templates, which is the most an account can keep. Delete one you don’t need.")
		}
	} else {
		_, err = o.db.Exec(`UPDATE email_templates SET name = $3, subject = $4, body = $5, design = $6, updated_at = NOW()
			WHERE id = $1 AND account_id = $2`, id, accountID, template.Name, template.Subject, template.Body, designValue(template.Design))
	}

	if err != nil {
		return o.fail(c, "saving", err)
	}

	saved, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading a saved template", err)
	}

	return o.data(c, status, saved)
}

func (o ownTemplates) Delete(c echo.Context, id int) error {
	result, err := o.db.Exec("DELETE FROM email_templates WHERE id = $1 AND account_id = $2", id, middleware.GetAccountID(c))
	if err != nil {
		return o.fail(c, "deleting", err)
	}

	if n, _ := result.RowsAffected(); n == 0 {
		return response.NotFound(c, "Template not found")
	}

	return o.data(c, http.StatusOK, true)
}

// Preview fills a template in for a subscriber called Asha.
func (o ownTemplates) Preview(c echo.Context, id int) error {
	accountID := middleware.GetAccountID(c)

	template, err := o.load(accountID, id)
	if err != nil {
		return o.fail(c, "reading", err)
	}

	mail, err := ownCampaigns{db: o.db}.show(accountID, campaignContent{Kind: "html", Subject: template.Subject, Body: template.Body}, nil)
	if err != nil {
		return o.fail(c, "previewing", err)
	}

	return o.data(c, http.StatusOK, mail["html"])
}
