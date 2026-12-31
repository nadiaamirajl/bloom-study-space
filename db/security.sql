BEGIN;
CREATE TABLE IF NOT EXISTS bloom_security_quota (
  user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
  scope text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL CHECK(hits>0),
  PRIMARY KEY(user_id,scope)
);
COMMIT;
