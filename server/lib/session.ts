// A signed session cookie: base64url(payload).base64url(HMAC-SHA256), 12 hours.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

import { config } from '../config.js';

const COOKIE_NAME = 'agentops_session';

interface Payload {
  sub: number;
  exp: number;
}

function sign(body: string): Buffer {
  return createHmac('sha256', config.sessionSecret).update(body).digest();
}

export function createSessionToken(userId: number): string {
  const payload: Payload = { sub: userId, exp: Date.now() + config.sessionMaxAgeMs };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body).toString('base64url')}`;
}

/** The user id inside a valid, unexpired token, or null. */
export function readSessionToken(token: string | undefined): number | null {
  if (!token) return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const given = Buffer.from(signature, 'base64url');
  const expected = sign(body);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<Payload>;
    if (typeof payload.sub !== 'number' || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function tokenFromRequest(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === COOKIE_NAME) return part.slice(index + 1).trim();
  }
  return undefined;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: config.sessionMaxAgeMs,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
}
