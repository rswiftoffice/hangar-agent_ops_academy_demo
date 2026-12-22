// Request and answer shapes of the sign-in API (yours to change). The server
// checks requests with them (parseInput) and the browser types and checks the
// answers (src/api/session.ts): one definition, so the two sides cannot drift.
// Code in shared/ runs in both, so it imports only zod and other shared files
// (by their .js name, './common.js'), never src/, server/ or a Node module.
import { z } from 'zod';

const MAX_USERNAME_CHARS = 100;
const MAX_PASSWORD_CHARS = 200;
const MIN_NEW_PASSWORD_CHARS = 12;
const NO_NUL = (s: string) => !s.includes('\u0000');
const NUL_MESSAGE = 'Remove the hidden control character.';

export const SignInRequest = z.object({
  username: z.string().trim().min(1, 'Enter your user name').max(MAX_USERNAME_CHARS).refine(NO_NUL, NUL_MESSAGE),
  password: z.string().min(1, 'Enter your password').max(MAX_PASSWORD_CHARS).refine(NO_NUL, NUL_MESSAGE),
});
export type SignInRequest = z.infer<typeof SignInRequest>;

export const UserRole = z.enum(['admin', 'learner']);
export type UserRole = z.infer<typeof UserRole>;

export const SessionUser = z.object({
  username: z.string(),
  role: UserRole,
  mustChangePassword: z.boolean(),
});
export type SessionUser = z.infer<typeof SessionUser>;

/** At least 12 characters, with a number or a special character. */
export const NewPassword = z
  .string()
  .min(MIN_NEW_PASSWORD_CHARS, `Use at least ${MIN_NEW_PASSWORD_CHARS} characters.`)
  .max(MAX_PASSWORD_CHARS, `Use at most ${MAX_PASSWORD_CHARS} characters.`)
  .refine((s) => /\p{N}|[^\p{L}\p{N}\s]/u.test(s), 'Include a number or a special character.')
  .refine(NO_NUL, NUL_MESSAGE);

export const ChangePasswordRequest = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(MAX_PASSWORD_CHARS).refine(NO_NUL, NUL_MESSAGE),
  newPassword: NewPassword,
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;
