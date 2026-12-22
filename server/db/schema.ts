// Creates the tables, seeds the owner's account and one sample learner, once
// per database, safely when two copies of the app start together.
import { config } from '../config.js';
import { hashPassword } from '../lib/password.js';
import { logEvent } from '../lib/logger.js';
import { markDatabaseReady, pool } from './pool.js';

const SCHEMA_LOCK_ID = 7304211;
const RETRY_FIRST_MS = 1000;
const RETRY_MAX_MS = 30000;
const SAMPLE_USERNAME = 'sample.learner';

const DDL = [
  `CREATE TABLE IF NOT EXISTS users (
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
   )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS salt text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'learner'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now()`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false`,
  `CREATE TABLE IF NOT EXISTS sign_in_failures (
     key text PRIMARY KEY,
     failures integer NOT NULL DEFAULT 0,
     window_start timestamptz NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE sign_in_failures ADD COLUMN IF NOT EXISTS failures integer NOT NULL DEFAULT 0`,
  `ALTER TABLE sign_in_failures ADD COLUMN IF NOT EXISTS window_start timestamptz NOT NULL DEFAULT now()`,
  `DO $$ BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
       ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'learner'));
     END IF;
   END $$`,
];

async function runSchemaStep(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SCHEMA_LOCK_ID]);
    for (const statement of DDL) await client.query(statement);

    const existing = await client.query<{ total: string }>('SELECT count(*) AS total FROM users');
    const tableWasEmpty = existing.rows[0]?.total === '0';
    if (tableWasEmpty && config.seedSampleData) {
      // No password and disabled: nobody can sign in as the sample until the admin sets one.
      await client.query(
        `INSERT INTO users (username, role, disabled, is_sample) VALUES ($1, 'learner', true, true)
         ON CONFLICT (username) DO NOTHING`,
        [SAMPLE_USERNAME],
      );
    }

    if (config.adminUsername && config.adminPassword) {
      const { hash, salt } = await hashPassword(config.adminPassword);
      await client.query(
        `INSERT INTO users (username, password_hash, salt, role, disabled, must_change_password)
         VALUES ($1, $2, $3, 'admin', false, false)
         ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, salt = EXCLUDED.salt,
           role = 'admin', disabled = false, must_change_password = false`,
        [config.adminUsername, hash, salt],
      );
    } else {
      logEvent('admin_not_configured', { note: 'ADMIN_USERNAME or ADMIN_PASSWORD is not set; no admin account was created' }, 'warn');
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs the schema step in the background, retrying with backoff until the database answers. */
export function startDatabase(): void {
  void (async () => {
    let wait = RETRY_FIRST_MS;
    for (;;) {
      try {
        await runSchemaStep();
        markDatabaseReady();
        logEvent('database_ready');
        return;
      } catch (error) {
        logEvent('database_setup_failed', { error: error instanceof Error ? error.message : String(error) }, 'warn');
        await sleep(wait);
        wait = Math.min(wait * 2, RETRY_MAX_MS);
      }
    }
  })();
}
