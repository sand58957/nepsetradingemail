package handlers

import (
	"bytes"
	"database/sql"
	"errors"
	"fmt"
	"image"
	_ "image/gif"  // reads the size of GIFs
	_ "image/jpeg" // and JPEGs
	_ "image/png"  // and PNGs
	"io"
	"log"
	"net/http"
	"path"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"github.com/labstack/echo/v4"

	"github.com/sandeep/nepsetradingemail/backend/internal/middleware"
	"github.com/sandeep/nepsetradingemail/backend/pkg/response"
)

// ownPictures holds the pictures one account uses in its emails. Admins work with
// the shared Listmonk files instead.
//
// They live in the database, and anybody who has the address can see one: the
// people who get the emails have to. The address can't be guessed.
type ownPictures struct {
	db      *sqlx.DB
	siteURL string
}

const (
	pictureMaxSize    = 5 << 20
	picturesPerOwner  = 60 << 20 // all pictures of an account together
	pictureCacheYears = 365 * 24 * time.Hour
)

// What mail programs show. No SVG: they don't show it, and it can carry scripts.
var pictureEndings = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp"}

type ownPicture struct {
	ID          int        `json:"id" db:"id"`
	UUID        string     `json:"uuid" db:"token"`
	Filename    string     `json:"filename" db:"filename"`
	ContentType string     `json:"content_type" db:"content_type"`
	URL         string     `json:"url" db:"-"`
	ThumbURL    string     `json:"thumb_url" db:"-"`
	Size        int        `json:"size" db:"size"`
	Width       int        `json:"-" db:"width"`
	Height      int        `json:"-" db:"height"`
	Meta        pictureBox `json:"meta" db:"-"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`
}

type pictureBox struct {
	Width  int `json:"width,omitempty"`
	Height int `json:"height,omitempty"`
}

const ownPictureColumns = "id, token, filename, content_type, size, width, height, created_at"

func (o ownPictures) dress(p ownPicture) ownPicture {
	p.URL = strings.TrimRight(o.siteURL, "/") + "/api/pictures/" + p.UUID + pictureEndings[p.ContentType]
	p.ThumbURL, p.Meta = p.URL, pictureBox{p.Width, p.Height}

	return p
}

func (o ownPictures) fail(c echo.Context, doing string, err error) error {
	var mistake automationMistake
	if errors.As(err, &mistake) {
		return response.BadRequest(c, string(mistake))
	}

	if errors.Is(err, sql.ErrNoRows) {
		return response.NotFound(c, "Picture not found")
	}

	log.Printf("[pictures] %s: %v", doing, err)

	return response.InternalError(c, "Something went wrong. Please try again.")
}

func (o ownPictures) List(c echo.Context) error {
	pictures := []ownPicture{}
	if err := o.db.Select(&pictures, "SELECT "+ownPictureColumns+" FROM email_pictures WHERE account_id = $1 ORDER BY id DESC",
		middleware.GetAccountID(c)); err != nil {
		return o.fail(c, "listing", err)
	}

	for i := range pictures {
		pictures[i] = o.dress(pictures[i])
	}

	return emailBook{o.db}.page(c, pictures, len(pictures), 1, max(len(pictures), 1))
}

func (o ownPictures) Get(c echo.Context, id string) error {
	var picture ownPicture
	if err := o.db.Get(&picture, "SELECT "+ownPictureColumns+" FROM email_pictures WHERE id = $1 AND account_id = $2",
		id, middleware.GetAccountID(c)); err != nil {
		return o.fail(c, "reading", err)
	}

	return emailBook{o.db}.data(c, http.StatusOK, o.dress(picture))
}

// save keeps the picture in the "file" field of a form.
func (o ownPictures) save(c echo.Context) (ownPicture, error) {
	accountID := middleware.GetAccountID(c)
	if accountID == 0 {
		return ownPicture{}, automationMistake("No account selected")
	}

	file, err := c.FormFile("file")
	if err != nil {
		return ownPicture{}, automationMistake("Choose a picture first")
	}

	if file.Size > pictureMaxSize {
		return ownPicture{}, automationMistake("This picture is larger than 5 MB. Make it smaller first.")
	}

	src, err := file.Open()
	if err != nil {
		return ownPicture{}, err
	}
	defer src.Close()

	data, err := io.ReadAll(io.LimitReader(src, pictureMaxSize+1))
	if err != nil {
		return ownPicture{}, err
	}

	// What the file is, not what its name says
	kind := http.DetectContentType(data)
	if pictureEndings[kind] == "" {
		return ownPicture{}, automationMistake("Use a JPG, PNG, GIF or WebP picture. Mail programs don’t show others.")
	}

	size, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil && kind != "image/webp" {
		return ownPicture{}, automationMistake("This picture seems to be damaged. Try another one.")
	}

	tx, err := o.db.Beginx()
	if err != nil {
		return ownPicture{}, err
	}
	defer tx.Rollback()

	// Holds the account, so two uploads at once can't both take the last space
	if _, err := tx.Exec("SELECT 1 FROM app_accounts WHERE id = $1 FOR NO KEY UPDATE", accountID); err != nil {
		return ownPicture{}, err
	}

	var used int
	if err := tx.Get(&used, "SELECT COALESCE(SUM(size), 0) FROM email_pictures WHERE account_id = $1", accountID); err != nil {
		return ownPicture{}, err
	}

	if used+len(data) > picturesPerOwner {
		return ownPicture{}, automationMistake(fmt.Sprintf("Your pictures take up all %d MB an account has. Delete some you don’t need.", picturesPerOwner>>20))
	}

	var picture ownPicture
	if err := tx.Get(&picture, `INSERT INTO email_pictures (account_id, filename, content_type, width, height, size, data)
		VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING `+ownPictureColumns,
		accountID, pictureName(file.Filename), kind, size.Width, size.Height, len(data), data); err != nil {
		return ownPicture{}, err
	}

	return o.dress(picture), tx.Commit()
}

func pictureName(name string) string {
	name = strings.TrimSpace(strings.ToValidUTF8(path.Base(strings.ReplaceAll(name, `\`, "/")), ""))
	if name == "" || name == "." || name == "/" {
		return "picture"
	}

	for utf8.RuneCountInString(name) > 120 {
		_, first := utf8.DecodeRuneInString(name)
		name = name[first:] // the end has the kind of file
	}

	return name
}

func (o ownPictures) Upload(c echo.Context) error {
	picture, err := o.save(c)
	if err != nil {
		return o.fail(c, "saving", err)
	}

	return emailBook{o.db}.data(c, http.StatusCreated, picture)
}

// Delete keeps pictures that an email shows, because it would lose them in
// inboxes too.
func (o ownPictures) Delete(c echo.Context, id string) error {
	accountID := middleware.GetAccountID(c)

	var used struct {
		Token string         `db:"token"`
		By    sql.NullString `db:"used_by"`
	}
	if err := o.db.Get(&used, `SELECT p.token, COALESCE(
			(SELECT name FROM email_campaigns WHERE account_id = p.account_id AND position(p.token::text IN body) > 0 ORDER BY id DESC LIMIT 1),
			(SELECT name FROM email_templates WHERE account_id = p.account_id AND position(p.token::text IN body) > 0 ORDER BY id DESC LIMIT 1)) AS used_by
		FROM email_pictures p WHERE p.id = $1 AND p.account_id = $2`, id, accountID); err != nil {
		return o.fail(c, "reading", err)
	}

	if used.By.Valid {
		return response.Error(c, http.StatusConflict, "“"+used.By.String+"” shows this picture. Without it, there would be a gap in the email, also in inboxes.")
	}

	if _, err := o.db.Exec("DELETE FROM email_pictures WHERE id = $1 AND account_id = $2", id, accountID); err != nil {
		return o.fail(c, "deleting", err)
	}

	return emailBook{o.db}.data(c, http.StatusOK, true)
}

// PictureHandler shows a picture to whoever has its address.
type PictureHandler struct {
	db *sqlx.DB
}

func NewPictureHandler(db *sqlx.DB) *PictureHandler { return &PictureHandler{db} }

func (h *PictureHandler) Show(c echo.Context) error {
	token, _, _ := strings.Cut(c.Param("file"), ".")
	if !unsubscribeToken.MatchString(token) {
		return c.NoContent(http.StatusNotFound)
	}

	var picture struct {
		ContentType string `db:"content_type"`
		Data        []byte `db:"data"`
	}

	// The address never shows another picture, so whoever has it needn't ask again
	etag := `"` + token + `"`
	headers := c.Response().Header()
	headers.Set("ETag", etag)
	headers.Set("Cache-Control", "public, max-age="+strconv.Itoa(int(pictureCacheYears.Seconds()))+", immutable")
	headers.Set("X-Content-Type-Options", "nosniff")
	headers.Set("Content-Security-Policy", "default-src 'none'")
	headers.Set("Cross-Origin-Resource-Policy", "cross-origin")

	// Emails show it anywhere, and the email designer runs on another site
	headers.Set("Access-Control-Allow-Origin", "*")
	headers.Del("Access-Control-Allow-Credentials")

	if c.Request().Header.Get("If-None-Match") == etag {
		return c.NoContent(http.StatusNotModified)
	}

	if err := h.db.Get(&picture, "SELECT content_type, data FROM email_pictures WHERE token = $1", token); err != nil {
		headers.Del("ETag")
		headers.Set("Cache-Control", "no-store")

		if errors.Is(err, sql.ErrNoRows) {
			return c.NoContent(http.StatusNotFound)
		}

		log.Printf("[pictures] showing: %v", err)

		return c.NoContent(http.StatusInternalServerError)
	}

	return c.Blob(http.StatusOK, picture.ContentType, picture.Data)
}
