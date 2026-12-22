// The admin's People page: account list, creating learners, disabling, resets.
import { z } from 'zod';

import { UserRole } from './session.js';

const MAX_INT4 = 2_147_483_647;
const MIN_USERNAME_CHARS = 3;
const MAX_USERNAME_CHARS = 50;

export const UserId = z.object({ id: z.coerce.number().int().min(1).max(MAX_INT4) });

export const Username = z
  .string()
  .trim()
  .toLowerCase()
  .min(MIN_USERNAME_CHARS, `Use at least ${MIN_USERNAME_CHARS} characters.`)
  .max(MAX_USERNAME_CHARS, `Use at most ${MAX_USERNAME_CHARS} characters.`)
  .regex(/^[a-z0-9._-]+$/, 'Use letters, numbers, dots, dashes and underscores only.');

export const NewUser = z.object({ username: Username });
export type NewUser = z.infer<typeof NewUser>;

export const SetDisabled = z.object({ disabled: z.boolean() });
export type SetDisabled = z.infer<typeof SetDisabled>;

export const ManagedUser = z.object({
  id: z.number().int(),
  username: z.string(),
  role: UserRole,
  disabled: z.boolean(),
  mustChangePassword: z.boolean(),
  hasPassword: z.boolean(),
  lastSignInAt: z.string().nullable(),
  isSample: z.boolean(),
});
export type ManagedUser = z.infer<typeof ManagedUser>;

/** The account plus its one-off password, shown to the admin once and never stored in plain text. */
export const OneOffPassword = z.object({ user: ManagedUser, password: z.string() });
export type OneOffPassword = z.infer<typeof OneOffPassword>;

export const SampleRemoval = z.object({ removed: z.number().int() });
export type SampleRemoval = z.infer<typeof SampleRemoval>;
