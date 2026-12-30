BEGIN;
CREATE TABLE IF NOT EXISTS bloom_library_documents (
  user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE CASCADE,
  semester_id text NOT NULL,
  revision integer NOT NULL CHECK (revision >= 1),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, semester_id)
);
-- Serialize reservations across accounts so concurrent uploads cannot exceed the quota.
CREATE TABLE IF NOT EXISTS bloom_library_quota_lock (id integer PRIMARY KEY CHECK (id = 1));
INSERT INTO bloom_library_quota_lock VALUES (1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS bloom_library_files (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES bloom_users(id) ON DELETE RESTRICT,
  semester_id text NOT NULL,
  topic_id text NOT NULL,
  name text NOT NULL,
  mime text NOT NULL,
  category text NOT NULL CHECK (category IN ('files','maps','cards','quiz')),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  status text NOT NULL CHECK (status IN ('pending','ready','failed','deleting')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bloom_library_files_user_idx ON bloom_library_files(user_id,semester_id);
COMMIT;
