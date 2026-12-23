package handlers

import (
	"os"
	"path/filepath"
	"slices"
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
	db.MustExec(`INSERT INTO sms_contacts (id, account_id, phone, name, created_at) VALUES
		(1, 901, '9800000001', 'A', '2026-01-01 00:00+00'), (2, 901, '9800000002', 'B', '2026-12-20 18:00+00'),
		(3, 901, '9800000003', 'C', '2026-12-20 18:30+00'), (4, 902, '9800000004', 'D', '2026-01-01 00:00+00')`)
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

	// Sent at 11:45 in Nepal, opened at 20:15. The second one was opened before the period began.
	db.MustExec(`INSERT INTO wa_contacts (id, account_id, phone, name) VALUES (1, 901, '9800000001', 'A'), (2, 902, '9800000004', 'D')`)
	db.MustExec(`INSERT INTO wa_campaigns (id, account_id, name, status, sent_count, started_at) VALUES
		(1, 901, 'Chat', 'sent', 2, '2026-12-21 06:00+00'), (2, 902, 'Their chat', 'sent', 1, '2026-12-21 06:00+00')`)
	db.MustExec(`INSERT INTO wa_campaign_messages (campaign_id, contact_id, status, submitted_at, read_at) VALUES
		(1, 1, 'read', '2026-12-21 06:00+00', '2026-12-21 14:30+00'),
		(1, 1, 'read', '2026-12-12 06:00+00', '2026-12-12 14:30+00'),
		(2, 2, 'read', '2026-12-21 06:00+00', '2026-12-21 14:30+00')`)

	h := NewDashboardHandler(nil, db)
	p, _ := newActivityPeriod("7d", time.Date(2026, 12, 22, 19, 0, 0, 0, time.UTC))

	for _, ch := range activityChannels {
		a := newChannelActivity(ch.id, p, true, ch.hasRead)
		if err := h.messageActivity(ch.tables, 901, p, a); err != nil {
			t.Fatalf("%s: %v", ch.id, err)
		}

		if ch.id == "whatsapp" {
			if a.Sent != 1 || *a.Read != 1 || a.ReadSeries[4] != 1 || a.PreviousRead != 1 {
				t.Errorf("wrong WhatsApp figures: %+v, read %d", a, *a.Read)
			}
			if a.sentHours[time.Monday][11] != 1 || a.readHours[time.Monday][20] != 1 || a.readHours[time.Saturday][20] != 0 {
				t.Errorf("wrong hours: sent %v, read %v", a.sentHours, a.readHours)
			}

			continue
		}

		if ch.id != "sms" {
			if a.Sent != 0 || a.EverSent {
				t.Errorf("%s should be empty: %+v", ch.id, a)
			}

			continue
		}

		// One contact is from before the period, two came on either side of midnight in Nepal
		if want := []int{1, 1, 1, 2, 3, 3, 3}; !slices.Equal(a.ContactSeries, want) {
			t.Errorf("contacts grew as %v, want %v", a.ContactSeries, want)
		}

		if a.Contacts != 3 || a.Campaigns != 3 || !a.EverSent || a.Sent != 2 || *a.Delivered != 1 || a.Failed != 1 || a.Series[5] != 1 || a.Series[6] != 1 {
			t.Errorf("wrong SMS figures: %+v, delivered %d", a, *a.Delivered)
		}
	}

	recent, waiting, err := h.activityCampaigns(901)
	if err != nil {
		t.Fatal(err)
	}

	if len(recent) != 2 || recent[0].Name != "Mine" || recent[1].Name != "Chat" || len(waiting) != 2 || waiting[0].Name != "Next" {
		t.Errorf("wrong campaigns: recent %+v, waiting %+v", recent, waiting)
	}
}
