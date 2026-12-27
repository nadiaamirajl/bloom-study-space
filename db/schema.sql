-- Bloom 2: PostgreSQL schema. Safe to run again on the same database.
-- Users, sessions and OAuth attempts are relational; each user's workspace
-- is a versioned JSONB document so the existing planner format is preserved.
BEGIN;
CREATE TABLE IF NOT EXISTS bloom_users (
  id uuid PRIMARY KEY,
  google_sub text UNIQUE NOT NULL,
  email text NOT NULL,
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bloom_workspaces (
  user_id uuid PRIMARY KEY REFERENCES bloom_users(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision >= 1),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bloom_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS bloom_sessions_user_idx ON bloom_sessions(user_id);
CREATE INDEX IF NOT EXISTS bloom_sessions_expiry_idx ON bloom_sessions(expires_at);

CREATE TABLE IF NOT EXISTS bloom_oauth_attempts (
  state_hash text PRIMARY KEY,
  browser_hash text NOT NULL,
  code_verifier text NOT NULL,
  nonce text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS bloom_oauth_attempts_expiry_idx ON bloom_oauth_attempts(expires_at);
COMMIT;
