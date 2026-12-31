-- Local sandbox only: payment events and grants are separate from workspace data.
BEGIN;
CREATE TABLE IF NOT EXISTS bloom_payment_orders (
  order_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
  plan_id text NOT NULL CHECK (plan_id IN ('monthly','semester')),
  amount integer NOT NULL CHECK ((plan_id='monthly' AND amount=12900) OR (plan_id='semester' AND amount=49000)),
  months integer NOT NULL CHECK ((plan_id='monthly' AND months=1) OR (plan_id='semester' AND months=6)),
  state text NOT NULL DEFAULT 'creating' CHECK (state IN ('creating','pending','paid','failed','expired','denied','canceled','review','refunded')),
  checkout_url text,
  transaction_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  access_from timestamptz,
  access_until timestamptz,
  CHECK ((access_from IS NULL AND access_until IS NULL) OR (access_from IS NOT NULL AND access_until > access_from))
);
CREATE INDEX IF NOT EXISTS bloom_payment_orders_user_idx ON bloom_payment_orders(user_id,created_at DESC);
ALTER TABLE bloom_payment_orders ADD COLUMN IF NOT EXISTS snap_token text;
COMMIT;
