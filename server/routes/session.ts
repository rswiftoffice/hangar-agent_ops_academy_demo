// Sign in, who am I, sign out and changing one's own password.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { config } from '../config.js';
import { ChangePasswordRequest, SessionUser, SignInRequest } from '../../shared/session.js';
import { parseInput } from '../hangar/validate.js';
import { clearSessionCookie, setSessionCookie, tokenFromRequest } from '../lib/session.js';
import { changeOwnPassword, signIn, toSessionUser, userForToken } from '../services/authService.js';
import { auditContext, currentUser, requireSessionAllowingPasswordChange } from './guards.js';

const TOO_MANY_MESSAGE = 'Too many failed sign-in attempts from this address. Try again in a few minutes.';

// Counts only failed attempts, so people behind one office address are never locked out by signing in.
const signInLimiter = rateLimit({
  windowMs: config.failureWindowMs,
  limit: config.ipFailureLimit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    res.status(429).json({ error: TOO_MANY_MESSAGE });
  },
});

export const sessionRouter = Router();

sessionRouter.get('/', async (req, res) => {
  const row = await userForToken(tokenFromRequest(req));
  const body: SessionUser | null = row && !row.disabled ? toSessionUser(row) : null;
  res.json(body);
});

sessionRouter.post('/', signInLimiter, async (req, res) => {
  const input = parseInput(SignInRequest, req.body);
  const { user, token } = await signIn(input.username, input.password, auditContext(req));
  setSessionCookie(res, token);
  const body: SessionUser = user;
  res.json(body);
});

sessionRouter.delete('/', (req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

sessionRouter.post('/password', requireSessionAllowingPasswordChange, async (req, res) => {
  const input = parseInput(ChangePasswordRequest, req.body);
  const account = currentUser(res);
  const body: SessionUser = await changeOwnPassword(account.id, input.currentPassword, input.newPassword, auditContext(req));
  res.json(body);
});
