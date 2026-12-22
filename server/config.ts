// Every setting the server reads, in one place. Each has a safe default so the
// app always starts; only the admin login comes from the platform.
import { randomBytes } from 'node:crypto';

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export const config = {
  databaseUrl: process.env.DATABASE_URL,
  // The platform sets JWT_SECRET for every replica. The random fallback only
  // keeps the server starting if it is somehow missing (sessions then reset on restart).
  sessionSecret: process.env.JWT_SECRET || randomBytes(32).toString('hex'),
  adminUsername: (process.env.ADMIN_USERNAME || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  seedSampleData: process.env.SEED_SAMPLE_DATA !== 'false',
  sessionMaxAgeMs: 12 * HOUR_MS,
  maxSignInFailures: 3,
  failureWindowMs: 15 * MINUTE_MS,
  ipFailureLimit: 30,
};
