package handlers

import (
	"slices"
	"testing"
	"time"
)

func activityDay(t *testing.T, s string) time.Time {
	t.Helper()

	d, err := time.ParseInLocation(time.DateOnly, s, nepalZone)
	if err != nil {
		t.Fatal(err)
	}

	return d
}

func TestActivityPeriod(t *testing.T) {
	// 22 Dec 2026, 18:30 UTC is already 23 Dec in Nepal
	now := time.Date(2026, 12, 22, 18, 30, 0, 0, time.UTC)

	for _, tc := range []struct {
		key, unit                  string
		count                      int
		first, last                string
		previousStart, previousEnd string
	}{
		{"7d", "day", 7, "2026-12-17", "2026-12-23", "2026-12-10", "2026-12-17"},
		{"30d", "day", 30, "2026-11-24", "2026-12-23", "2026-10-25", "2026-11-24"},
		{"12w", "week", 12, "2026-10-01", "2026-12-17", "2026-07-09", "2026-10-01"},
		{"12m", "month", 12, "2026-01-01", "2026-12-01", "2025-01-01", "2025-12-24"},
	} {
		p, ok := newActivityPeriod(tc.key, now)
		if !ok || p.unit != tc.unit || len(p.columns) != tc.count {
			t.Fatalf("%s: got %q with %d columns (%v)", tc.key, p.unit, len(p.columns), ok)
		}

		for name, got := range map[string][2]string{
			"first":          {p.columns[0].Format(time.DateOnly), tc.first},
			"last":           {p.columns[tc.count-1].Format(time.DateOnly), tc.last},
			"previous start": {p.previousStart.Format(time.DateOnly), tc.previousStart},
			"previous end":   {p.previousEnd.Format(time.DateOnly), tc.previousEnd},
			"end":            {p.end.Format(time.DateOnly), "2026-12-24"},
		} {
			if got[0] != got[1] {
				t.Errorf("%s: %s is %s, want %s", tc.key, name, got[0], got[1])
			}
		}
	}

	if _, ok := newActivityPeriod("90d", now); ok {
		t.Error("a range the dashboard doesn't offer was accepted")
	}
}

func TestActivityColumns(t *testing.T) {
	now := activityDay(t, "2026-12-23")

	for _, tc := range []struct {
		key, day string
		want     int
	}{
		{"7d", "2026-12-16", -1},
		{"7d", "2026-12-17", 0},
		{"7d", "2026-12-23", 6},
		{"7d", "2026-12-24", -1},
		{"12w", "2026-10-07", 0},
		{"12w", "2026-10-08", 1},
		{"12w", "2026-12-23", 11},
		{"12m", "2025-12-31", -1},
		{"12m", "2026-02-28", 1},
		{"12m", "2026-12-01", 11},
	} {
		p, _ := newActivityPeriod(tc.key, now)
		if got := p.column(activityDay(t, tc.day)); got != tc.want {
			t.Errorf("%s: %s is in column %d, want %d", tc.key, tc.day, got, tc.want)
		}
	}
}

func TestActivityAdd(t *testing.T) {
	p, _ := newActivityPeriod("7d", activityDay(t, "2026-12-23"))
	a := newChannelActivity("whatsapp", p, true, true)
	email := newChannelActivity("email", p, false, false)

	for _, c := range []*channelActivity{a, email} {
		c.add(p, activityDay(t, "2026-12-23").Add(17*time.Hour), messageCounts{Sent: 10, Delivered: 9, Read: 4, Failed: 1})
		c.add(p, activityDay(t, "2026-12-20"), messageCounts{Sent: 5, Delivered: 5, Read: 5})
		c.add(p, activityDay(t, "2026-12-12"), messageCounts{Sent: 7, Delivered: 6, Read: 3, Failed: 2}) // the week before
		c.add(p, activityDay(t, "2026-11-01"), messageCounts{Sent: 99, Delivered: 99, Read: 99, Failed: 99})
	}

	if a.Sent != 15 || *a.Delivered != 14 || *a.Read != 9 || a.Failed != 1 || a.Series[6] != 10 || a.Series[3] != 5 {
		t.Errorf("wrong totals: %+v, delivered %d, read %d", a, *a.Delivered, *a.Read)
	}
	if a.PreviousSent != 7 || a.PreviousDelivered != 6 || a.PreviousRead != 3 {
		t.Errorf("wrong totals for the week before: %+v", a)
	}
	if a.DeliveredSeries[6] != 9 || a.DeliveredSeries[3] != 5 || a.ReadSeries[6] != 4 || a.ReadSeries[3] != 5 {
		t.Errorf("wrong columns: delivered %v, read %v", a.DeliveredSeries, a.ReadSeries)
	}

	// 23 December 2026 is a Wednesday, the 20th a Sunday
	if a.sentHours[time.Wednesday][17] != 10 || a.sentHours[time.Sunday][0] != 5 {
		t.Errorf("wrong hours: %v", a.sentHours)
	}

	if email.Sent != 15 || email.Delivered != nil || email.DeliveredSeries != nil || email.Read != nil || email.ReadSeries != nil {
		t.Errorf("email got reports it doesn't have: %+v", email)
	}
}

func TestActivityContacts(t *testing.T) {
	p, _ := newActivityPeriod("7d", activityDay(t, "2026-12-23"))
	a := newChannelActivity("sms", p, true, false)
	a.ContactSeries = make([]int, len(p.columns))

	a.addContacts(p, activityDay(t, "2026-01-01"), 100)
	a.addContacts(p, activityDay(t, "2026-12-17"), 1)
	a.addContacts(p, activityDay(t, "2026-12-20"), 20)
	a.addContacts(p, activityDay(t, "2026-12-23"), 3)

	if want := []int{101, 101, 101, 121, 121, 121, 124}; a.Contacts != 124 || !slices.Equal(a.ContactSeries, want) {
		t.Errorf("got %d contacts, %v, want %v", a.Contacts, a.ContactSeries, want)
	}
}

func TestMergeEmailCampaigns(t *testing.T) {
	at := func(s string) *time.Time { d := activityDay(t, s); return &d }

	recent, waiting := mergeEmailCampaigns(
		[]activityCampaign{{Channel: "sms", Date: *at("2026-12-18")}, {Channel: "sms", Date: *at("2026-11-06")}},
		[]activityCampaign{{Channel: "sms", Status: "scheduled", ScheduledAt: at("2027-01-01")}, {Channel: "sms", Status: "draft", Date: *at("2026-12-20")}},
		[]activityCampaign{
			{Channel: "email", Status: "finished", Date: *at("2026-12-10")},
			{Channel: "email", Status: "scheduled", ScheduledAt: at("2026-12-30")},
			{Channel: "email", Status: "draft", Date: *at("2026-12-21")},
		})

	if len(recent) != 3 || recent[1].Channel != "email" {
		t.Errorf("recent campaigns are out of order: %+v", recent)
	}

	order := ""
	for _, c := range waiting {
		order += c.Channel + " " + c.Status + ", "
	}

	if order != "email scheduled, sms scheduled, email draft, sms draft, " {
		t.Errorf("waiting campaigns are out of order: %s", order)
	}
}
