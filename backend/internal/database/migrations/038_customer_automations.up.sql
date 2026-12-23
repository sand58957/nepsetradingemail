-- Automations that customers can use, and the email lists they start from.
-- Migrations run again at every start, so everything here can be repeated safely.

-- Email lists and subscribers of one account. The shared Listmonk lists stay as they are, for admins.
CREATE TABLE IF NOT EXISTS email_lists (
    id              SERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(account_id, name)
);

CREATE TABLE IF NOT EXISTS email_subscribers (
    id              SERIAL PRIMARY KEY,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    email           TEXT NOT NULL CHECK (email = lower(email)),
    name            TEXT NOT NULL DEFAULT '',
    status          TEXT NOT NULL DEFAULT 'enabled' CHECK (status IN ('enabled', 'disabled', 'blocklisted', 'unsubscribed')),
    token           UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(account_id, email)
);

CREATE TABLE IF NOT EXISTS email_list_members (
    list_id         INT NOT NULL REFERENCES email_lists(id) ON DELETE CASCADE,
    subscriber_id   INT NOT NULL REFERENCES email_subscribers(id) ON DELETE CASCADE,
    added_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (list_id, subscriber_id)
);

CREATE INDEX IF NOT EXISTS idx_email_list_members_subscriber ON email_list_members(subscriber_id);

-- Who unsubscribed from an account. Kept when the subscriber is deleted, so
-- adding or importing the address again doesn't start the emails again.
CREATE TABLE IF NOT EXISTS email_unsubscribes (
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    email           TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (account_id, email)
);

ALTER TABLE app_automations ADD COLUMN IF NOT EXISTS account_id INT REFERENCES app_accounts(id) ON DELETE CASCADE;
ALTER TABLE app_automations ADD COLUMN IF NOT EXISTS list_id INT;
ALTER TABLE app_automations ADD COLUMN IF NOT EXISTS sender_id INT;
ALTER TABLE app_automations ADD COLUMN IF NOT EXISTS leave_with_list BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE app_automations ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_app_automations_account ON app_automations(account_id);

-- Automations made before this belonged to nobody and never sent anything. They
-- go to the platform owner's account, switched off, so none starts sending by itself.
UPDATE app_automations SET is_active = false, account_id = (
    SELECT m.account_id FROM app_account_members m JOIN app_users u ON u.id = m.user_id
    WHERE u.role = 'superadmin' ORDER BY m.account_id LIMIT 1
) WHERE account_id IS NULL;

-- One person's way through one automation
CREATE TABLE IF NOT EXISTS app_automation_runs (
    id              BIGSERIAL PRIMARY KEY,
    automation_id   INT NOT NULL REFERENCES app_automations(id) ON DELETE CASCADE,
    account_id      INT NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
    subscriber_id   INT NOT NULL REFERENCES email_subscribers(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'left')),
    last_step_id    INT,
    last_order      INT NOT NULL DEFAULT 0,
    next_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attempts        INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(automation_id, subscriber_id)
);

CREATE INDEX IF NOT EXISTS idx_app_automation_runs_due ON app_automation_runs(account_id, next_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_app_automation_runs_subscriber ON app_automation_runs(subscriber_id);

-- An email of an automation goes to a person once: one log row per run and step
ALTER TABLE app_automation_logs ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES app_automation_runs(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_automation_logs_once ON app_automation_logs(run_id, step_id);
