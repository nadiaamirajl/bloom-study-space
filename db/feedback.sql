-- Run once in the Bloom production database (safe to rerun).
-- Separate from accounts/workspaces; no account IDs or IP addresses.
BEGIN;
CREATE TABLE IF NOT EXISTS bloom_feedback (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL CHECK (category IN ('suggestion','bug','general','privacy')),
  area text NOT NULL CHECK (area IN ('general','landing','workspace','courses','calendar','assessments','grades','garden','tools','account')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 2000),
  reply_email text CHECK (reply_email IS NULL OR char_length(reply_email) BETWEEN 3 AND 254)
);
CREATE INDEX IF NOT EXISTS bloom_feedback_created_idx ON bloom_feedback(created_at);
CREATE TABLE IF NOT EXISTS bloom_feedback_quota (
  hour_start timestamptz PRIMARY KEY,
  submissions integer NOT NULL CHECK (submissions BETWEEN 1 AND 60)
);
COMMIT;
