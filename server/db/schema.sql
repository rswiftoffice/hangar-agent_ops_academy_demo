-- Tables of the app. Run by the server at start-up (server/db/schema.ts, under
-- an advisory lock) and readable by Hangar as the repository's SQL schema file.
-- Every statement is safe to run again: IF NOT EXISTS only, never a DROP.

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password_hash text,
  salt text,
  role text NOT NULL DEFAULT 'learner',
  disabled boolean NOT NULL DEFAULT false,
  must_change_password boolean NOT NULL DEFAULT false,
  last_sign_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_sample boolean NOT NULL DEFAULT false
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;

ALTER TABLE users ADD COLUMN IF NOT EXISTS salt text;

ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'learner';

ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false;

ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz;

ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS sign_in_failures (
  key text PRIMARY KEY,
  failures integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE sign_in_failures ADD COLUMN IF NOT EXISTS failures integer NOT NULL DEFAULT 0;

ALTER TABLE sign_in_failures ADD COLUMN IF NOT EXISTS window_start timestamptz NOT NULL DEFAULT now();

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'learner'));
  END IF;
END $$;
