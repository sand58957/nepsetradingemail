package handlers

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// Counts, days and campaign lists come from the account's own rows only.
func TestActivityFromDatabase(t *testing.T) {
	db := waTestDB(t)

	for _, name := range []string{"public_api", "telegram", "messenger", "phone_sms"} {
		files, _ := filepath.Glob(filepath.Join("..", "database", "migrations", "*_"+name+".up.sql"))
		if len(files) != 1 {
			t.Fatalf("expected one %s migration, found %v", name, files)
		}

		migration, err := os.ReadFile(files[0])
		if err != nil {
			t.Fatal(err)
		}

		db.MustExec(string(migration))
	}

	db.MustExec(`INSERT INTO app_accounts (id) VALUES (901), (902)`)
	db.MustExec(`INSERT INTO sms_contacts (id, account_id, phone, name) VALUES (1, 901, '9800000001', 'A'), (2, 901, '9800000002', 'B'),
		(3, 901, '9800000003', 'C'), (4, 902, '9800000004', 'D')`)
	db.MustExec(`INSERT INTO sms_campaigns (id, account_id, name, message_text, status, sent_count, started_at, scheduled_at) VALUES
		(1, 901, 'Mine', 'x', 'sent', 2, '2026-12-22 18:00+00', NULL),
		(2, 902, 'Theirs', 'x', 'sent', 1, '2026-12-22 18:00+00', NULL),
		(3, 901, 'Next', 'x', 'scheduled', 0, NULL, '2027-01-01 03:00+00'),
		(4, 901, 'Unfinished', 'x', 'draft', 0, NULL, NULL)`)

	// 18:00 UTC is still the 22nd in Nepal, 18:30 UTC is the 23rd
	db.MustExec(`INSERT INTO sms_campaign_messages (campaign_id, contact_id, status, submitted_at, failed_at) VALUES
		(1, 1, 'delivered', '2026-12-22 18:00+00', NULL),
		(1, 2, 'submitted', '2026-12-22 18:30+00', NULL),
		(1, 3, 'failed', NULL, '2026-12-22 18:30+00'),
		(2, 4, 'delivered', '2026-12-22 18:00+00', NULL)`)

	h := NewDashboardHandler(nil, db)
	p, _ := newActivityPeriod("7d", time.Date(2026, 12, 22, 19, 0, 0, 0, time.UTC))

	for _, ch := range activityChannels {
		a := channelActivity{ID: ch.id, Series: make([]int, 7)}
		if err := h.messageActivity(ch.tables, 901, p, &a); err != nil {
			t.Fatalf("%s: %v", ch.id, err)
		}

		if ch.id != "sms" {
			if a.Sent != 0 || a.EverSent {
				t.Errorf("%s should be empty: %+v", ch.id, a)
			}

			continue
		}

		if a.Contacts != 3 || a.Campaigns != 3 || !a.EverSent || a.Sent != 2 || *a.Delivered != 1 || a.Failed != 1 || a.Series[5] != 1 || a.Series[6] != 1 {
			t.Errorf("wrong SMS figures: %+v, delivered %d", a, *a.Delivered)
		}
	}

	recent, waiting, err := h.activityCampaigns(901)
	if err != nil {
		t.Fatal(err)
	}

	if len(recent) != 1 || recent[0].Name != "Mine" || len(waiting) != 2 || waiting[0].Name != "Next" {
		t.Errorf("wrong campaigns: recent %+v, waiting %+v", recent, waiting)
	}
}
