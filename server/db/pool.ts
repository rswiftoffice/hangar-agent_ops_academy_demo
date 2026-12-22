import pg from 'pg';

import { config } from '../config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
// A dropped idle connection (a database restart, failover or idle timeout) emits 'error':
// with no listener the whole process exits; with this one it logs and the pool replaces it.
pool.on('error', (err) => console.error(JSON.stringify({ msg: 'database_pool_error', error: err.message })));

let ready = false;

/** True once the schema step has committed; the API answers 503 until then. */
export function isDatabaseReady(): boolean {
  return ready;
}

export function markDatabaseReady(): void {
  ready = true;
}
