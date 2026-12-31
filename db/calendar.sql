-- R27: separate local Calendar OAuth credentials, independent of login.
BEGIN;
CREATE TABLE IF NOT EXISTS bloom_calendar_connections (
 user_id uuid PRIMARY KEY REFERENCES bloom_users(id) ON DELETE CASCADE,
 refresh_cipher text,
 calendar_id text,
 connected_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bloom_calendar_attempts (
 state_hash text PRIMARY KEY,
 browser_hash text NOT NULL,
 user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
 verifier text NOT NULL,
 nonce text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS bloom_calendar_attempt_expiry ON bloom_calendar_attempts(expires_at);
CREATE TABLE IF NOT EXISTS bloom_calendar_preferences (
 user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
 semester_id text NOT NULL,
 prefs jsonb NOT NULL,
 last_sync timestamptz NOT NULL DEFAULT now(),
 result jsonb NOT NULL,
 PRIMARY KEY(user_id,semester_id)
);
COMMIT;
