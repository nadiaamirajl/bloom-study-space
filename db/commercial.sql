BEGIN;
CREATE TABLE IF NOT EXISTS bloom_release_environment (
  id integer PRIMARY KEY CHECK (id=1),
  mode text NOT NULL CHECK(mode IN ('local','staging','production'))
);
CREATE TABLE IF NOT EXISTS bloom_plus_seats (
  user_id uuid PRIMARY KEY REFERENCES bloom_users(id) ON DELETE RESTRICT,
  reserved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bloom_payment_orders ADD COLUMN IF NOT EXISTS terms_version text;
COMMIT;
