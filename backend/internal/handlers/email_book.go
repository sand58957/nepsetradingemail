package handlers

import (
	"database/sql"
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
	"github.com/sandeep/nepsetradingemail/backend/internal/models"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// emailBook holds the email lists and subscribers that belong to one account.
//
// Admins work with the shared Listmonk lists; everybody else gets these. The
// answers have the same shape as Listmonk's, so the same screens show both. Every
// query names the account, which comes from the signed-in token and never from
// the request.
type emailBook struct {
	db *sqlx.DB
}

// emailImportMax is how many people one import may hold.
const emailImportMax = 50000

var (
	errUnknownEmailList   = errors.New("one of the lists doesn't exist any more")
	emailStatusChoices    = map[string]bool{"enabled": true, "disabled": true, "blocklisted": true, "unsubscribed": true}
	searchWildcardEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
)

type ownEmailList struct {
	ID              int       `json:"id" db:"id"`
	UUID            string    `json:"uuid" db:"-"`
	Name            string    `json:"name" db:"name"`
	Type            string    `json:"type" db:"-"`
	Optin           string    `json:"optin" db:"-"`
	Tags            []string  `json:"tags" db:"-"`
	Description     string    `json:"description" db:"description"`
	SubscriberCount int       `json:"subscriber_count" db:"subscriber_count"`
	CreatedAt       time.Time `json:"created_at" db:"created_at"`
	UpdatedAt       time.Time `json:"updated_at" db:"updated_at"`
}

type ownSubscriber struct {
	ID        int                    `json:"id" db:"id"`
	UUID      string                 `json:"uuid" db:"-"`
	Email     string                 `json:"email" db:"email"`
	Name      string                 `json:"name" db:"name"`
	Status    string                 `json:"status" db:"status"`
	Lists     []ownEmailList         `json:"lists" db:"-"`
	Attribs   map[string]interface{} `json:"attribs" db:"-"`
	CreatedAt time.Time              `json:"created_at" db:"created_at"`
	UpdatedAt time.Time              `json:"updated_at" db:"updated_at"`
}

const (
	ownListColumns = `l.id, l.name, l.description, l.created_at, l.updated_at,
		(SELECT COUNT(*) FROM email_list_members m WHERE m.list_id = l.id) AS subscriber_count`
	ownSubscriberColumns = `s.id, s.email, s.name, s.status, s.created_at, s.updated_at`
)

// data answers in Listmonk's shape, which has no "success" field.
func (b emailBook) data(c echo.Context, status int, data interface{}) error {
	return c.JSON(status, map[string]interface{}{"data": data})
}

func (b emailBook) page(c echo.Context, results interface{}, total, page, perPage int) error {
	return b.data(c, http.StatusOK, map[string]interface{}{
		"results": results, "total": total, "per_page": perPage, "page": page,
	})
}

func (b emailBook) fail(c echo.Context, doing string, err error) error {
	log.Printf("[email-book] %s: %v", doing, err)

	return response.InternalError(c, "Something went wrong. Please try again.")
}

func pageOf(c echo.Context) (page, perPage int) {
	page, perPage = 1, 20

	if v, err := strconv.Atoi(c.QueryParam("page")); err == nil && v > 0 {
		page = v
	}

	if v, err := strconv.Atoi(c.QueryParam("per_page")); err == nil && v > 0 && v <= 500 {
		perPage = v
	}

	return page, perPage
}

func isUniqueViolation(err error) bool {
	var pqErr *pq.Error

	return errors.As(err, &pqErr) && pqErr.Code == "23505"
}

// ============================================================
// Lists
// ============================================================

func dressLists(lists []ownEmailList) []ownEmailList {
	if lists == nil {
		return []ownEmailList{}
	}

	for i := range lists {
		lists[i].Type, lists[i].Optin, lists[i].Tags = "private", "single", []string{}
	}

	return lists
}

func (b emailBook) getList(accountID int, id string) (ownEmailList, error) {
	var list ownEmailList
	err := b.db.Get(&list, "SELECT "+ownListColumns+" FROM email_lists l WHERE l.id = $1 AND l.account_id = $2", id, accountID)

	return dressLists([]ownEmailList{list})[0], err
}

func (b emailBook) Lists(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	page, perPage := pageOf(c)
	search := "%" + searchWildcardEscaper.Replace(strings.TrimSpace(c.QueryParam("query"))) + "%"

	var total int
	if err := b.db.Get(&total, "SELECT COUNT(*) FROM email_lists WHERE account_id = $1 AND name ILIKE $2", accountID, search); err != nil {
		return b.fail(c, "counting lists", err)
	}

	var lists []ownEmailList
	if err := b.db.Select(&lists, "SELECT "+ownListColumns+` FROM email_lists l
		WHERE l.account_id = $1 AND l.name ILIKE $2 ORDER BY l.created_at DESC, l.id DESC LIMIT $3 OFFSET $4`,
		accountID, search, perPage, (page-1)*perPage); err != nil {
		return b.fail(c, "reading lists", err)
	}

	return b.page(c, dressLists(lists), total, page, perPage)
}

func (b emailBook) GetList(c echo.Context, id string) error {
	list, err := b.getList(middleware.GetAccountID(c), id)
	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "List not found")
	}

	if err != nil {
		return b.fail(c, "reading a list", err)
	}

	return b.data(c, http.StatusOK, list)
}

// SaveList creates a list, or changes the one with this id.
func (b emailBook) SaveList(c echo.Context, id string) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	name := strings.TrimSpace(req.Name)
	if name == "" || utf8.RuneCountInString(name) > 200 {
		return response.BadRequest(c, "Give the list a name of up to 200 characters")
	}

	var savedID int
	var err error
	status := http.StatusOK

	if id == "" {
		status = http.StatusCreated
		err = b.db.Get(&savedID, `INSERT INTO email_lists (account_id, name, description) VALUES ($1, $2, $3) RETURNING id`,
			accountID, name, strings.TrimSpace(req.Description))
	} else {
		err = b.db.Get(&savedID, `UPDATE email_lists SET name = $3, description = $4, updated_at = NOW()
			WHERE id = $1 AND account_id = $2 RETURNING id`, id, accountID, name, strings.TrimSpace(req.Description))
	}

	switch {
	case errors.Is(err, sql.ErrNoRows):
		return response.NotFound(c, "List not found")
	case isUniqueViolation(err):
		return response.Error(c, http.StatusConflict, "You already have a list with this name")
	case err != nil:
		return b.fail(c, "saving a list", err)
	}

	list, err := b.getList(accountID, strconv.Itoa(savedID))
	if err != nil {
		return b.fail(c, "reading a saved list", err)
	}

	return b.data(c, status, list)
}

func (b emailBook) DeleteList(c echo.Context, id string) error {
	accountID := middleware.GetAccountID(c)

	var using string
	err := b.db.Get(&using, "SELECT name FROM app_automations WHERE account_id = $1 AND list_id = $2 AND is_active LIMIT 1", accountID, id)
	if err == nil {
		return response.Error(c, http.StatusConflict,
			fmt.Sprintf("The automation “%s” starts from this list. Switch it off first.", using))
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return b.fail(c, "looking for automations of a list", err)
	}

	err = b.db.Get(&using, `SELECT c.name FROM email_campaigns c JOIN email_campaign_lists x ON x.campaign_id = c.id
		WHERE c.account_id = $1 AND x.list_id = $2 AND c.status = 'scheduled' LIMIT 1`, accountID, id)
	if err == nil {
		return response.Error(c, http.StatusConflict,
			fmt.Sprintf("The campaign “%s” is scheduled for this list. Cancel its schedule first.", using))
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return b.fail(c, "looking for campaigns of a list", err)
	}

	result, err := b.db.Exec("DELETE FROM email_lists WHERE id = $1 AND account_id = $2", id, accountID)
	if err != nil {
		return b.fail(c, "deleting a list", err)
	}

	if n, _ := result.RowsAffected(); n == 0 {
		return response.NotFound(c, "List not found")
	}

	return b.data(c, http.StatusOK, true)
}

// ============================================================
// Subscribers
// ============================================================

// withLists fills in the lists each subscriber is on.
func (b emailBook) withLists(people []ownSubscriber) ([]ownSubscriber, error) {
	if len(people) == 0 {
		return []ownSubscriber{}, nil
	}

	ids := make([]int, len(people))
	at := make(map[int]int, len(people))

	for i := range people {
		ids[i], at[people[i].ID] = people[i].ID, i
		people[i].Lists, people[i].Attribs = []ownEmailList{}, map[string]interface{}{}
	}

	var rows []struct {
		ownEmailList
		SubscriberID int `db:"subscriber_id"`
	}
	if err := b.db.Select(&rows, "SELECT "+ownListColumns+`, lm.subscriber_id FROM email_list_members lm
		JOIN email_lists l ON l.id = lm.list_id WHERE lm.subscriber_id = ANY($1) ORDER BY l.name`, pq.Array(ids)); err != nil {
		return nil, err
	}

	for _, row := range rows {
		person := &people[at[row.SubscriberID]]
		person.Lists = append(person.Lists, dressLists([]ownEmailList{row.ownEmailList})[0])
	}

	return people, nil
}

func (b emailBook) getSubscriber(accountID int, id string) (ownSubscriber, error) {
	var person ownSubscriber
	if err := b.db.Get(&person, "SELECT "+ownSubscriberColumns+" FROM email_subscribers s WHERE s.id = $1 AND s.account_id = $2", id, accountID); err != nil {
		return person, err
	}

	people, err := b.withLists([]ownSubscriber{person})
	if err != nil {
		return person, err
	}

	return people[0], nil
}

func (b emailBook) Subscribers(c echo.Context) error {
	// Admin screens search with a piece of SQL, which only Listmonk may run
	if c.QueryParam("query") != "" {
		return response.BadRequest(c, "Search with the search and status fields")
	}

	accountID := middleware.GetAccountID(c)
	page, perPage := pageOf(c)
	search := "%" + searchWildcardEscaper.Replace(strings.TrimSpace(c.QueryParam("search"))) + "%"
	listID, _ := strconv.Atoi(c.QueryParam("list_id"))

	where := ` FROM email_subscribers s WHERE s.account_id = $1 AND (s.name ILIKE $2 OR s.email ILIKE $2)
		AND ($3 = '' OR s.status = $3)
		AND ($4 = 0 OR EXISTS (SELECT 1 FROM email_list_members m WHERE m.subscriber_id = s.id AND m.list_id = $4))`
	args := []interface{}{accountID, search, c.QueryParam("status"), listID}

	var total int
	if err := b.db.Get(&total, "SELECT COUNT(*)"+where, args...); err != nil {
		return b.fail(c, "counting subscribers", err)
	}

	var people []ownSubscriber
	if err := b.db.Select(&people, "SELECT "+ownSubscriberColumns+where+" ORDER BY s.created_at DESC, s.id DESC LIMIT $5 OFFSET $6",
		append(args, perPage, (page-1)*perPage)...); err != nil {
		return b.fail(c, "reading subscribers", err)
	}

	people, err := b.withLists(people)
	if err != nil {
		return b.fail(c, "reading the lists of subscribers", err)
	}

	return b.page(c, people, total, page, perPage)
}

func (b emailBook) GetSubscriber(c echo.Context, id string) error {
	person, err := b.getSubscriber(middleware.GetAccountID(c), id)
	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Subscriber not found")
	}

	if err != nil {
		return b.fail(c, "reading a subscriber", err)
	}

	return b.data(c, http.StatusOK, person)
}

// ownLists checks that every list is the account's own.
func ownLists(q sqlx.Queryer, accountID int, listIDs []int) error {
	if len(listIDs) == 0 {
		return nil
	}

	var missing int
	if err := sqlx.Get(q, &missing, `SELECT COUNT(*) FROM unnest($2::int[]) AS wanted(id)
		WHERE NOT EXISTS (SELECT 1 FROM email_lists l WHERE l.id = wanted.id AND l.account_id = $1)`,
		accountID, pq.Array(listIDs)); err != nil {
		return err
	}

	if missing > 0 {
		return errUnknownEmailList
	}

	return nil
}

type emailPerson struct{ Email, Name string }

// add puts people in the account and on the lists. It returns how many were new
// and how many of the new ones didn't fit in the plan. Someone who unsubscribed
// before comes back as unsubscribed.
func (b emailBook) add(tx *sqlx.Tx, accountID int, people []emailPerson, listIDs []int, rename bool) (added, noRoom int, err error) {
	// Two imports at once must not both see the same free places
	if _, err = tx.Exec("SELECT 1 FROM app_accounts WHERE id = $1 FOR UPDATE", accountID); err != nil {
		return 0, 0, err
	}

	if err = ownLists(tx, accountID, listIDs); err != nil {
		return 0, 0, err
	}

	limits, err := planLimits(tx, accountID)
	if err != nil {
		return 0, 0, err
	}

	emails := make([]string, len(people))
	for i, p := range people {
		emails[i] = p.Email
	}

	var existing []string
	if err = tx.Select(&existing, "SELECT email FROM email_subscribers WHERE account_id = $1 AND email = ANY($2)", accountID, pq.Array(emails)); err != nil {
		return 0, 0, err
	}

	var count int
	if err = tx.Get(&count, "SELECT COUNT(*) FROM email_subscribers WHERE account_id = $1", accountID); err != nil {
		return 0, 0, err
	}

	known := make(map[string]bool, len(existing))
	for _, email := range existing {
		known[email] = true
	}

	var keepEmails, keepNames []string

	for _, p := range people {
		if !known[p.Email] {
			if limits.MaxSubscribers >= 0 && count >= limits.MaxSubscribers {
				noRoom++
				continue
			}

			count++
			added++
		}

		keepEmails, keepNames = append(keepEmails, p.Email), append(keepNames, p.Name)
	}

	if len(keepEmails) == 0 {
		return added, noRoom, nil
	}

	if _, err = tx.Exec(`
		INSERT INTO email_subscribers (account_id, email, name, status)
		SELECT $1, p.email, p.name, CASE WHEN EXISTS (
			SELECT 1 FROM email_unsubscribes u WHERE u.account_id = $1 AND u.email = p.email) THEN 'unsubscribed' ELSE 'enabled' END
		FROM unnest($2::text[], $3::text[]) AS p(email, name)
		ON CONFLICT (account_id, email) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
		WHERE $4 AND EXCLUDED.name <> ''`,
		accountID, pq.Array(keepEmails), pq.Array(keepNames), rename); err != nil {
		return 0, 0, err
	}

	_, err = tx.Exec(`
		INSERT INTO email_list_members (list_id, subscriber_id)
		SELECT l.id, s.id FROM email_subscribers s CROSS JOIN unnest($3::int[]) AS l(id)
		WHERE s.account_id = $1 AND s.email = ANY($2)
		ON CONFLICT DO NOTHING`, accountID, pq.Array(keepEmails), pq.Array(listIDs))

	return added, noRoom, err
}

func cleanEmail(email string) (string, bool) {
	email = strings.ToLower(strings.TrimSpace(email))

	return email, len(email) <= 254 && emailRegex.MatchString(email)
}

func (b emailBook) CreateSubscriber(c echo.Context) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	var req struct {
		Email  string `json:"email"`
		Name   string `json:"name"`
		Status string `json:"status"`
		Lists  []int  `json:"lists"`
	}
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	email, ok := cleanEmail(req.Email)
	if !ok {
		return response.BadRequest(c, "Please enter a valid email address")
	}

	if req.Status == "" {
		req.Status = "enabled"
	}

	if !emailStatusChoices[req.Status] {
		return response.BadRequest(c, "Unknown status")
	}

	tx, err := b.db.Beginx()
	if err != nil {
		return b.fail(c, "adding a subscriber", err)
	}
	defer tx.Rollback()

	added, noRoom, err := b.add(tx, accountID, []emailPerson{{email, strings.TrimSpace(req.Name)}}, req.Lists, false)
	if errors.Is(err, errUnknownEmailList) {
		return response.BadRequest(c, "One of the lists doesn't exist any more")
	}

	if err != nil {
		return b.fail(c, "adding a subscriber", err)
	}

	if noRoom > 0 {
		return response.Forbidden(c, "You have reached the subscriber limit of your plan")
	}

	if added == 0 {
		return response.Error(c, http.StatusConflict, "This person is already a subscriber")
	}

	var id int
	if err := tx.Get(&id, `UPDATE email_subscribers SET status = CASE WHEN status = 'unsubscribed' THEN status ELSE $3 END
		WHERE account_id = $1 AND email = $2 RETURNING id`, accountID, email, req.Status); err != nil {
		return b.fail(c, "adding a subscriber", err)
	}

	if err := tx.Commit(); err != nil {
		return b.fail(c, "adding a subscriber", err)
	}

	person, err := b.getSubscriber(accountID, strconv.Itoa(id))
	if err != nil {
		return b.fail(c, "reading a new subscriber", err)
	}

	return b.data(c, http.StatusOK, person)
}

func (b emailBook) UpdateSubscriber(c echo.Context, id string) error {
	accountID := middleware.GetAccountID(c)

	var req struct {
		Email  *string `json:"email"`
		Name   *string `json:"name"`
		Status *string `json:"status"`
		Lists  *[]int  `json:"lists"`
	}
	if err := c.Bind(&req); err != nil {
		return response.BadRequest(c, "Invalid request body")
	}

	tx, err := b.db.Beginx()
	if err != nil {
		return b.fail(c, "changing a subscriber", err)
	}
	defer tx.Rollback()

	var person ownSubscriber
	err = tx.Get(&person, "SELECT "+ownSubscriberColumns+" FROM email_subscribers s WHERE s.id = $1 AND s.account_id = $2 FOR UPDATE", id, accountID)
	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Subscriber not found")
	}

	if err != nil {
		return b.fail(c, "reading a subscriber", err)
	}

	if req.Name != nil {
		person.Name = strings.TrimSpace(*req.Name)
	}

	if req.Status != nil && *req.Status != person.Status {
		if !emailStatusChoices[*req.Status] {
			return response.BadRequest(c, "Unknown status")
		}

		if person.Status == "unsubscribed" {
			return response.BadRequest(c, "This person unsubscribed, so you can't email them again")
		}

		person.Status = *req.Status
	}

	if req.Email != nil {
		email, ok := cleanEmail(*req.Email)
		if !ok {
			return response.BadRequest(c, "Please enter a valid email address")
		}

		person.Email = email
	}

	if person.Status == "unsubscribed" {
		if _, err := tx.Exec("INSERT INTO email_unsubscribes (account_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING", accountID, person.Email); err != nil {
			return b.fail(c, "changing a subscriber", err)
		}
	}

	_, err = tx.Exec(`UPDATE email_subscribers SET email = $3, name = $4, updated_at = NOW(), status = CASE WHEN EXISTS (
			SELECT 1 FROM email_unsubscribes u WHERE u.account_id = $2 AND u.email = $3) THEN 'unsubscribed' ELSE $5 END
		WHERE id = $1 AND account_id = $2`, id, accountID, person.Email, person.Name, person.Status)
	if isUniqueViolation(err) {
		return response.Error(c, http.StatusConflict, "Another subscriber already has this email address")
	}

	if err != nil {
		return b.fail(c, "changing a subscriber", err)
	}

	if req.Lists != nil {
		if err := ownLists(tx, accountID, *req.Lists); errors.Is(err, errUnknownEmailList) {
			return response.BadRequest(c, "One of the lists doesn't exist any more")
		} else if err != nil {
			return b.fail(c, "changing the lists of a subscriber", err)
		}

		// Lists the person stays on keep the day they joined
		if _, err := tx.Exec("DELETE FROM email_list_members WHERE subscriber_id = $1 AND list_id <> ALL($2)", person.ID, pq.Array(*req.Lists)); err != nil {
			return b.fail(c, "changing the lists of a subscriber", err)
		}

		if _, err := tx.Exec(`INSERT INTO email_list_members (list_id, subscriber_id)
			SELECT l.id, $1 FROM unnest($2::int[]) AS l(id) ON CONFLICT DO NOTHING`, person.ID, pq.Array(*req.Lists)); err != nil {
			return b.fail(c, "changing the lists of a subscriber", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return b.fail(c, "changing a subscriber", err)
	}

	return b.GetSubscriber(c, id)
}

func (b emailBook) DeleteSubscriber(c echo.Context, id string) error {
	result, err := b.db.Exec("DELETE FROM email_subscribers WHERE id = $1 AND account_id = $2", id, middleware.GetAccountID(c))
	if err != nil {
		return b.fail(c, "deleting a subscriber", err)
	}

	if n, _ := result.RowsAffected(); n == 0 {
		return response.NotFound(c, "Subscriber not found")
	}

	return b.data(c, http.StatusOK, true)
}

// DeleteSubscribers deletes the people named in the request, or everybody in the
// account when it names nobody.
func (b emailBook) DeleteSubscribers(c echo.Context) error {
	var req struct {
		IDs *[]int `json:"ids"`
	}
	if c.Request().ContentLength != 0 {
		if err := (&echo.DefaultBinder{}).BindBody(c, &req); err != nil {
			return response.BadRequest(c, "Invalid request body")
		}
	}

	query, args := "DELETE FROM email_subscribers WHERE account_id = $1", []interface{}{middleware.GetAccountID(c)}
	if req.IDs != nil {
		query, args = query+" AND id = ANY($2)", append(args, pq.Array(*req.IDs))
	}

	result, err := b.db.Exec(query, args...)
	if err != nil {
		return b.fail(c, "deleting subscribers", err)
	}

	deleted, _ := result.RowsAffected()

	return response.Success(c, map[string]interface{}{
		"message": fmt.Sprintf("Successfully deleted %d subscribers", deleted), "deleted": deleted, "failed": 0,
	})
}

func (b emailBook) Import(c echo.Context, req models.APIImportRequest) error {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return response.BadRequest(c, "No account selected")
	}

	if len(req.Subscribers) > emailImportMax {
		return response.BadRequest(c, fmt.Sprintf("Import up to %d people at a time", emailImportMax))
	}

	// The last row wins when an address is in the file twice
	at := make(map[string]int, len(req.Subscribers))
	people := make([]emailPerson, 0, len(req.Subscribers))
	invalid, repeated := 0, 0

	for _, row := range req.Subscribers {
		email, ok := cleanEmail(row.Email)
		if !ok {
			invalid++
			continue
		}

		name := strings.TrimSpace(row.Name)

		if i, seen := at[email]; seen {
			repeated++

			if name != "" {
				people[i].Name = name
			}

			continue
		}

		at[email] = len(people)
		people = append(people, emailPerson{email, name})
	}

	tx, err := b.db.Beginx()
	if err != nil {
		return b.fail(c, "importing subscribers", err)
	}
	defer tx.Rollback()

	added, noRoom, err := b.add(tx, accountID, people, req.ListIDs, req.Overwrite)
	if errors.Is(err, errUnknownEmailList) {
		return response.BadRequest(c, "One of the lists doesn't exist any more")
	}

	if err != nil {
		return b.fail(c, "importing subscribers", err)
	}

	if err := tx.Commit(); err != nil {
		return b.fail(c, "importing subscribers", err)
	}

	return response.Success(c, map[string]interface{}{
		"total":      len(req.Subscribers),
		"successful": len(people) - noRoom,
		"added":      added,
		"failed":     invalid,
		"skipped":    repeated + noRoom,
		"over_limit": noRoom,
		"errors":     []interface{}{},
	})
}

// counts are the figures on the email overview.
func (b emailBook) counts(accountID int) (total, active, lists int, meters []ownEmailList, err error) {
	if err = b.db.QueryRow(`SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'enabled'),
		(SELECT COUNT(*) FROM email_lists WHERE account_id = $1) FROM email_subscribers WHERE account_id = $1`,
		accountID).Scan(&total, &active, &lists); err != nil {
		return 0, 0, 0, nil, err
	}

	err = b.db.Select(&meters, "SELECT "+ownListColumns+` FROM email_lists l
		WHERE l.account_id = $1 ORDER BY subscriber_count DESC, l.name LIMIT 100`, accountID)

	return total, active, lists, dressLists(meters), err
}
