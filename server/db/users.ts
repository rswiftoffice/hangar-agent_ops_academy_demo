// Data access for accounts and the sign-in failure counters. Every query is parameterised.
import { config } from '../config.js';
import { pool } from './pool.js';

export interface UserRow {
  id: number;
  username: string;
  password_hash: string | null;
  salt: string | null;
  role: 'admin' | 'learner';
  disabled: boolean;
  must_change_password: boolean;
  last_sign_in_at: Date | null;
  is_sample: boolean;
}

const COLUMNS =
  'id, username, password_hash, salt, role, disabled, must_change_password, last_sign_in_at, is_sample';

export async function findByUsername(username: string): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE username = $1`, [username]);
  return result.rows[0] ?? null;
}

export async function findById(id: number): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function listUsers(): Promise<UserRow[]> {
  const result = await pool.query<UserRow>(
    `SELECT ${COLUMNS} FROM users ORDER BY (role = 'admin') DESC, username`,
  );
  return result.rows;
}

/** The new learner, or null when the user name is taken. */
export async function insertLearner(username: string, hash: string, salt: string): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    `INSERT INTO users (username, password_hash, salt, role, must_change_password)
     VALUES ($1, $2, $3, 'learner', true)
     ON CONFLICT (username) DO NOTHING
     RETURNING ${COLUMNS}`,
    [username, hash, salt],
  );
  return result.rows[0] ?? null;
}

export async function setPassword(id: number, hash: string, salt: string, mustChange: boolean): Promise<void> {
  await pool.query(
    'UPDATE users SET password_hash = $2, salt = $3, must_change_password = $4 WHERE id = $1',
    [id, hash, salt, mustChange],
  );
}

/** Only learners can be disabled or enabled, and one with no password stays disabled. */
export async function setLearnerDisabled(id: number, disabled: boolean): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    `UPDATE users SET disabled = $2
     WHERE id = $1 AND role = 'learner' AND ($2::boolean OR password_hash IS NOT NULL)
     RETURNING ${COLUMNS}`,
    [id, disabled],
  );
  return result.rows[0] ?? null;
}

export async function touchSignIn(id: number): Promise<void> {
  await pool.query('UPDATE users SET last_sign_in_at = now() WHERE id = $1', [id]);
}

export async function deleteSampleLearners(): Promise<number> {
  const result = await pool.query("DELETE FROM users WHERE is_sample AND role = 'learner'");
  return result.rowCount ?? 0;
}

/** Counts one failure in a single statement; the count restarts once the window has passed. */
export async function recordFailure(key: string): Promise<number> {
  const window = `${config.failureWindowMs} milliseconds`;
  const result = await pool.query<{ failures: number }>(
    `INSERT INTO sign_in_failures (key, failures, window_start) VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       failures = CASE WHEN sign_in_failures.window_start < now() - $2::interval THEN 1 ELSE sign_in_failures.failures + 1 END,
       window_start = CASE WHEN sign_in_failures.window_start < now() - $2::interval THEN now() ELSE sign_in_failures.window_start END
     RETURNING failures`,
    [key, window],
  );
  return result.rows[0]?.failures ?? 1;
}

export async function failuresInWindow(key: string): Promise<number> {
  const result = await pool.query<{ failures: number }>(
    `SELECT failures FROM sign_in_failures WHERE key = $1 AND window_start > now() - $2::interval`,
    [key, `${config.failureWindowMs} milliseconds`],
  );
  return result.rows[0]?.failures ?? 0;
}

export async function clearFailures(key: string): Promise<void> {
  await pool.query('DELETE FROM sign_in_failures WHERE key = $1', [key]);
}
