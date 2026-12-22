// Signing in, the sign-in lockout and changing one's own password.
import { config } from '../config.js';
import {
  clearFailures,
  failuresInWindow,
  findById,
  findByUsername,
  recordFailure,
  setPassword,
  touchSignIn,
  type UserRow,
} from '../db/users.js';
import { HttpError } from '../hangar/validate.js';
import { logEvent, type AuditContext } from '../lib/logger.js';
import { hashPassword, spendVerificationTime, verifyPassword } from '../lib/password.js';
import { createSessionToken, readSessionToken } from '../lib/session.js';
import type { SessionUser } from '../../shared/session.js';

const HTTP_TOO_MANY = 429;
const WRONG_LOGIN = 'Wrong user name or password.';
const LOCKED_OUT = 'Too many failed attempts. Try again in 15 minutes.';

export function toSessionUser(row: UserRow): SessionUser {
  return { username: row.username, role: row.role, mustChangePassword: row.must_change_password };
}

/** The account a session cookie belongs to, or null (no cookie, bad signature, expired, unknown). */
export async function userForToken(token: string | undefined): Promise<UserRow | null> {
  const id = readSessionToken(token);
  return id === null ? null : findById(id);
}

// The owner's account counts failures per user name and client address, so guesses from
// elsewhere can never keep the owner out; learners count per user name.
function failureKey(username: string, user: UserRow | null, ip: string): string {
  return user?.role === 'admin' ? `admin:${username}:${ip}` : `user:${username}`;
}

async function assertNotLocked(key: string, ctx: AuditContext, userId?: number): Promise<void> {
  if ((await failuresInWindow(key)) >= config.maxSignInFailures) {
    logEvent('sign_in_locked_out', { userId, ip: ctx.ip, requestId: ctx.requestId }, 'warn');
    throw new HttpError(HTTP_TOO_MANY, LOCKED_OUT);
  }
}

export async function signIn(
  rawUsername: string,
  password: string,
  ctx: AuditContext,
): Promise<{ user: SessionUser; token: string }> {
  const username = rawUsername.trim().toLowerCase();
  const row = await findByUsername(username);
  const key = failureKey(username, row, ctx.ip);
  await assertNotLocked(key, ctx, row?.id);

  const hasPassword = Boolean(row?.password_hash && row.salt);
  let matches = false;
  if (row?.password_hash && row.salt) matches = await verifyPassword(password, row.password_hash, row.salt);
  else await spendVerificationTime(password);

  if (!row || !hasPassword || !matches) {
    const failures = await recordFailure(key);
    logEvent('sign_in_failed', { userId: row?.id, failures, ip: ctx.ip, requestId: ctx.requestId }, 'warn');
    throw new HttpError(401, WRONG_LOGIN);
  }
  if (row.disabled) {
    logEvent('sign_in_refused_disabled', { userId: row.id, requestId: ctx.requestId }, 'warn');
    throw new HttpError(403, 'This account is disabled. Ask the admin to enable it.');
  }
  await clearFailures(key);
  await touchSignIn(row.id);
  logEvent('sign_in_succeeded', { userId: row.id, role: row.role, requestId: ctx.requestId });
  return { user: toSessionUser(row), token: createSessionToken(row.id) };
}

export async function changeOwnPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
  ctx: AuditContext,
): Promise<SessionUser> {
  const row = await findById(userId);
  if (!row || row.disabled) throw new HttpError(401, 'Sign in again.');
  const key = `password:${row.id}`;
  await assertNotLocked(key, ctx, row.id);

  const matches = row.password_hash && row.salt ? await verifyPassword(currentPassword, row.password_hash, row.salt) : false;
  if (!matches) {
    await recordFailure(key);
    logEvent('password_change_failed', { userId: row.id, requestId: ctx.requestId }, 'warn');
    throw new HttpError(400, 'Some fields are not valid.', { currentPassword: 'Your current password is not right.' });
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, 'Some fields are not valid.', {
      newPassword: 'Choose a password different from your current one.',
    });
  }
  const { hash, salt } = await hashPassword(newPassword);
  await setPassword(row.id, hash, salt, false);
  await clearFailures(key);
  logEvent('password_changed', { userId: row.id, requestId: ctx.requestId });
  return toSessionUser({ ...row, must_change_password: false });
}
