// Access checks run on the server for every protected request (IM8 as-7).
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

import type { UserRow } from '../db/users.js';
import { HttpError } from '../hangar/validate.js';
import type { AuditContext } from '../lib/logger.js';
import { tokenFromRequest } from '../lib/session.js';
import { userForToken } from '../services/authService.js';

/** The signed-in account, set by requireSession. */
export function currentUser(res: Response): UserRow {
  return res.locals.account as UserRow;
}

export function auditContext(req: Request): AuditContext {
  return { requestId: randomUUID(), ip: req.ip ?? 'unknown' };
}

function sessionGuard(allowPasswordChange: boolean): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const row = await userForToken(tokenFromRequest(req));
    if (!row || row.disabled) throw new HttpError(401, 'Sign in to continue.');
    if (row.must_change_password && !allowPasswordChange) {
      throw new HttpError(403, 'Choose a new password before you continue.');
    }
    res.locals.account = row;
    next();
  };
}

/** Any signed-in account; one that must change its password can only reach the password route. */
export const requireSession = sessionGuard(false);
export const requireSessionAllowingPasswordChange = sessionGuard(true);

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (currentUser(res).role !== 'admin') throw new HttpError(403, 'Only the admin can do this.');
  next();
}
