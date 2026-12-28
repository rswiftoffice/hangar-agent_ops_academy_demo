// Creates the tables, seeds the owner's account and one sample learner, once
// per database, safely when two copies of the app start together.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { config } from '../config.js';
import { hashPassword } from '../lib/password.js';
import { logEvent } from '../lib/logger.js';
import { markDatabaseReady, pool } from './pool.js';

const SCHEMA_LOCK_ID = 7304211;
const RETRY_FIRST_MS = 1000;
const RETRY_MAX_MS = 30000;
const SAMPLE_USERNAME = 'sample.learner';

// The statements live in schema.sql beside this file, so Hangar can read and run
// the same schema the server applies here.
const DDL = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8');

async function runSchemaStep(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SCHEMA_LOCK_ID]);
    await client.query(DDL);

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
