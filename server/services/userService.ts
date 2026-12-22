// What the admin can do to accounts. Only learners can be changed here, so the
// owner's account can never be disabled or removed from this page.
import {
  deleteSampleLearners,
  findById,
  insertLearner,
  listUsers,
  setLearnerDisabled,
  setPassword,
  type UserRow,
} from '../db/users.js';
import { HttpError } from '../hangar/validate.js';
import { logEvent, type AuditContext } from '../lib/logger.js';
import { generateOneOffPassword, hashPassword } from '../lib/password.js';
import type { ManagedUser, OneOffPassword } from '../../shared/users.js';

export function toManagedUser(row: UserRow): ManagedUser {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    disabled: row.disabled,
    mustChangePassword: row.must_change_password,
    hasPassword: Boolean(row.password_hash),
    lastSignInAt: row.last_sign_in_at ? row.last_sign_in_at.toISOString() : null,
    isSample: row.is_sample,
  };
}

export async function listManagedUsers(): Promise<ManagedUser[]> {
  return (await listUsers()).map(toManagedUser);
}

async function requireLearner(id: number): Promise<UserRow> {
  const row = await findById(id);
  if (!row) throw new HttpError(404, 'That account does not exist.');
  if (row.role !== 'learner') throw new HttpError(409, 'The admin account cannot be changed here.');
  return row;
}

export async function createLearner(username: string, adminId: number, ctx: AuditContext): Promise<OneOffPassword> {
  const password = generateOneOffPassword();
  const { hash, salt } = await hashPassword(password);
  const row = await insertLearner(username, hash, salt);
  if (!row) throw new HttpError(409, 'That user name is already taken.', { username: 'That user name is already taken.' });
  logEvent('account_created', { userId: row.id, actorId: adminId, requestId: ctx.requestId });
  return { user: toManagedUser(row), password };
}

export async function setDisabled(id: number, disabled: boolean, adminId: number, ctx: AuditContext): Promise<ManagedUser> {
  const existing = await requireLearner(id);
  const row = await setLearnerDisabled(id, disabled);
  if (!row) {
    throw new HttpError(409, `${existing.username} has no password yet. Reset the password first, then enable the account.`);
  }
  logEvent(disabled ? 'account_disabled' : 'account_enabled', { userId: id, actorId: adminId, requestId: ctx.requestId });
  return toManagedUser(row);
}

/** A new one-off password; the old one stops working and the learner must choose their own at next sign-in. */
export async function resetPassword(id: number, adminId: number, ctx: AuditContext): Promise<OneOffPassword> {
  await requireLearner(id);
  const password = generateOneOffPassword();
  const { hash, salt } = await hashPassword(password);
  await setPassword(id, hash, salt, true);
  const row = await findById(id);
  if (!row) throw new HttpError(404, 'That account does not exist.');
  logEvent('password_reset_by_admin', { userId: id, actorId: adminId, requestId: ctx.requestId });
  return { user: toManagedUser(row), password };
}

export async function removeSampleData(adminId: number, ctx: AuditContext): Promise<number> {
  const removed = await deleteSampleLearners();
  logEvent('sample_data_removed', { removed, actorId: adminId, requestId: ctx.requestId });
  return removed;
}
