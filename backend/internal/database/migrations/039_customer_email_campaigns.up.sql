-- Email campaigns, templates and pictures that belong to one account. The shared
-- Listmonk campaigns stay as they are, for admins.
-- Migrations run again at every start, so everything here can be repeated safely.

CREATE TABLE IF NOT EXISTS email_campaigns (
    id              SERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    subject         TEXT NOT NULL DEFAULT '',
    preheader       TEXT NOT NULL DEFAULT '',
    sender_id       INT,                            -- app_domains; the account's first sender when empty
    to_everyone     BOOLEAN NOT NULL DEFAULT false, -- all subscribers, whatever list they are on
    content_type    TEXT NOT NULL DEFAULT 'plain' CHECK (content_type IN ('plain', 'html')),
    body            TEXT NOT NULL DEFAULT '',       -- the message, or the whole page of a designed email
    design          JSONB,                          -- what the drag-and-drop editor opens again
    button_text     TEXT NOT NULL DEFAULT '',
    button_url      TEXT NOT NULL DEFAULT '',
    status          TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'scheduled', 'running', 'paused', 'cancelled', 'finished')),
    status_reason   TEXT NOT NULL DEFAULT '',       -- why it paused by itself
    send_at         TIMESTAMPTZ,
    started_at      TIMESTAMPTZ,
    finished_at     TIMESTAMPTZ,
    retry_at        TIMESTAMPTZ,                    -- rests until then after a problem on the sending side
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_campaigns_account ON email_campaigns(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_live ON email_campaigns(status) WHERE status IN ('scheduled', 'running');

CREATE TABLE IF NOT EXISTS email_campaign_lists (
    campaign_id     INT NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
    list_id         INT NOT NULL REFERENCES email_lists(id) ON DELETE CASCADE,
    PRIMARY KEY (campaign_id, list_id)
);

CREATE INDEX IF NOT EXISTS idx_email_campaign_lists_list ON email_campaign_lists(list_id);

-- Everybody a campaign goes to, written down when it starts. One row per address,
-- so a person on two lists, or a restart in the middle, never means two emails.
CREATE TABLE IF NOT EXISTS email_campaign_recipients (
    id              BIGSERIAL PRIMARY KEY,
    campaign_id     INT NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
    subscriber_id   INT REFERENCES email_subscribers(id) ON DELETE SET NULL,
    email           TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'sending', 'sent', 'failed', 'skipped', 'unknown')),
    reason          TEXT NOT NULL DEFAULT '',
    attempts        INT NOT NULL DEFAULT 0,
    next_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (campaign_id, email)
);

CREATE INDEX IF NOT EXISTS idx_email_campaign_recipients_due ON email_campaign_recipients(campaign_id, next_at, id) WHERE status = 'waiting';
CREATE INDEX IF NOT EXISTS idx_email_campaign_recipients_status ON email_campaign_recipients(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_email_campaign_recipients_subscriber ON email_campaign_recipients(subscriber_id);

-- Test emails, counted per day
CREATE TABLE IF NOT EXISTS email_campaign_tests (
    id              BIGSERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_campaign_tests_account ON email_campaign_tests(account_id, created_at);

CREATE TABLE IF NOT EXISTS email_templates (
    id              SERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    subject         TEXT NOT NULL DEFAULT '',
    body            TEXT NOT NULL DEFAULT '',
    design          JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_templates_account ON email_templates(account_id);

-- Pictures in emails. The token is the public address: whoever gets the email has to see them.
CREATE TABLE IF NOT EXISTS email_pictures (
    id              SERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    token           UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    filename        TEXT NOT NULL,
    content_type    TEXT NOT NULL,
    width           INT NOT NULL DEFAULT 0,
    height          INT NOT NULL DEFAULT 0,
    size            INT NOT NULL,
    data            BYTEA NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_pictures_account ON email_pictures(account_id);
