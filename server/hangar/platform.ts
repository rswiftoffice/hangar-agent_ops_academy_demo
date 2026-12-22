// Hangar platform file: rewritten on every change, never edit it.
// Security headers, the health check, the same-origin guard for writes, and
// serving the built React app. The app's own routes go in server/app.ts.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';

const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist');
const SPA_INDEX = path.join(DIST_DIR, 'index.html');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const ASSETS_MAX_AGE = '1y';
const HEALTH_PATH = '/health';
const API_PREFIX = '/api';
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Every path the built app answers with its index.html: anything that is not
// the API or the health check (client-side routes such as /requests/42). That
// includes an address no route matches: the server cannot know the router's
// routes, so it answers 200 and the app's own "Page not found" route shows
// (ADR-064). A request that does not accept HTML still gets the 404 below.
const SPA_ROUTE = /^\/(?!api(?:\/|$)|health$).*/;
// Only an origin (scheme, host, optional port) may join frame-ancestors.
const ORIGIN_PATTERN = /^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?$/;
// The portal's origin is also written into index.html for src/main.tsx, which
// trusts the theme message only from it. https only, and the allow-list leaves
// no character that could end the attribute, so it needs no escaping.
const HTTPS_ORIGIN_PATTERN = /^https:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?$/;
const PORTAL_ORIGIN_META_NAME = 'hangar-portal-origin';
// Which build answered: a short hash of the built index.html, sent on every
// /api answer and written into the page, so the browser can tell when a
// server from another build answered during a deploy (src/lib/api.ts asks
// that request again when it was a route the server does not have yet).
const BUILD_META_NAME = 'hangar-build';
const BUILD_HEADER = 'X-Hangar-Build';
const NO_ROUTE_HEADER = 'X-Hangar-No-Route';
// Marks a 5xx a route threw on purpose (HttpError(503, ...)), whose message is
// the answer. The browser reads the header, never the words, to tell it from
// the app's start-up 503 (src/lib/api.ts).
const EXPOSED_HEADER = 'X-Hangar-Exposed';
const MARK_SET = '1';
const BUILD_ID_CHARS = 16;
const HEAD_END = '</head>';
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CLIENT_ERROR = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_STATUS_END = 600;
// A field map larger than this is never sent back (validate.ts caps it lower).
const MAX_FIELD_ERRORS = 50;

interface RequestError {
  status?: unknown;
  statusCode?: unknown;
  expose?: unknown;
  message?: unknown;
  fields?: unknown;
}

/** The build's id, or undefined for an app without a built page (server only). */
const BUILD_ID = fs.existsSync(SPA_INDEX)
  ? createHash('sha256').update(fs.readFileSync(SPA_INDEX)).digest('hex').slice(0, BUILD_ID_CHARS)
  : undefined;

function frameAncestors(): string[] {
  // Hangar's Preview pane frames the app from the portal's own origin.
  const portal = process.env.HANGAR_PORTAL_ORIGIN;
  return portal && ORIGIN_PATTERN.test(portal) ? ["'self'", portal] : ["'self'"];
}

/** index.html with the portal's origin as a <meta> tag, or unchanged when the origin is not a plain https one. */
function indexWithPortalOrigin(html: string, portal: string | undefined): string {
  if (!portal || !HTTPS_ORIGIN_PATTERN.test(portal) || !html.includes(HEAD_END)) return html;
  const meta = `<meta name="${PORTAL_ORIGIN_META_NAME}" content="${portal}" />`;
  return html.replace(HEAD_END, () => `${meta}${HEAD_END}`);
}

/** index.html with the build's id as a <meta> tag (a hex hash: nothing to escape). */
function indexWithBuild(html: string): string {
  if (!BUILD_ID || !html.includes(HEAD_END)) return html;
  const meta = `<meta name="${BUILD_META_NAME}" content="${BUILD_ID}" />`;
  return html.replace(HEAD_END, () => `${meta}${HEAD_END}`);
}

function sameOriginGuard(req: Request, res: Response, next: NextFunction) {
  if (!UNSAFE_METHODS.has(req.method)) return next();
  const fetchSite = req.get('sec-fetch-site');
  if (fetchSite) {
    if (fetchSite === 'same-origin' || fetchSite === 'none') return next();
    return res.status(HTTP_FORBIDDEN).json({ error: 'Cross-site request rejected' });
  }
  const origin = req.get('origin');
  // Neither header: not a browser, so no ambient cookie to abuse.
  if (!origin) return next();
  if (origin === `${req.protocol}://${req.get('host')}`) return next();
  return res.status(HTTP_FORBIDDEN).json({ error: 'Cross-site request rejected' });
}

/** Headers, GET /health and the same-origin guard: before any app route. */
export function applyPlatformMiddleware(app: Express): void {
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // Radix and sonner inject <style> at run time (IM8 as-9 mitigating factor).
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: frameAncestors(),
        },
      },
      // X-Frame-Options cannot name the portal; frame-ancestors above replaces it.
      frameguard: false,
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.get(HEALTH_PATH, (req, res) => {
    res.status(200).json({ status: 'ok' });
  });
  if (BUILD_ID) {
    const buildId = BUILD_ID;
    app.use(API_PREFIX, (req, res, next) => {
      res.set(BUILD_HEADER, buildId);
      next();
    });
  }
  app.use(sameOriginGuard);
}

/** The built React app: hashed assets cached for a year, every page route gets index.html. */
export function mountSpa(app: Express): void {
  if (!fs.existsSync(SPA_INDEX)) return;
  // Read once: the build output does not change while the server runs.
  const indexHtml = indexWithBuild(
    indexWithPortalOrigin(fs.readFileSync(SPA_INDEX, 'utf8'), process.env.HANGAR_PORTAL_ORIGIN),
  );
  const serveIndex = (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-cache');
    res.type('html').send(indexHtml);
  };
  app.use('/assets', express.static(ASSETS_DIR, { immutable: true, maxAge: ASSETS_MAX_AGE, fallthrough: false, dotfiles: 'deny' }));
  // The same page, with the same tag, at its own address (the static handler
  // below would send the file without it).
  app.get('/index.html', serveIndex);
  // dotfiles 'deny': a hidden file a future build tool leaves in dist (a
  // manifest, a cache folder) is never served (Kiro audit M1, 2026-10-14).
  app.use(express.static(DIST_DIR, { index: false, dotfiles: 'deny' }));
  app.get(SPA_ROUTE, (req, res, next) => {
    if (!req.accepts('html')) return next();
    serveIndex(req, res);
  });
}

/** The per-field messages of a validation error (validate.ts), when they are plain text. */
function fieldMessages(fields: unknown): Record<string, string> | undefined {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return undefined;
  const entries = Object.entries(fields as Record<string, unknown>).slice(0, MAX_FIELD_ERRORS);
  if (!entries.every(([, message]) => typeof message === 'string')) return undefined;
  return Object.fromEntries(entries) as Record<string, string>;
}

/**
 * JSON 404 for unknown API routes, and one error handler that never shows a
 * stack trace. A route's own `HttpError` shows its status and message, a 5xx
 * one too except 500 (`HttpError(503, 'Sign-in is closed ...')`); a 500, and
 * any error not marked `expose`, answers "Something went wrong".
 */
export function finishRoutes(app: Express): void {
  app.use(API_PREFIX, (req, res) => {
    res.set(NO_ROUTE_HEADER, MARK_SET);
    // Not proof that nothing ran: the app's own middleware (app.use) and a
    // route that did work and passed the request on may have run first, so the
    // browser repeats only a GET or HEAD for this 404, never a write.
    res.status(HTTP_NOT_FOUND).json({ error: 'Not found' });
  });
  app.use((req, res) => {
    res.status(HTTP_NOT_FOUND).type('text/plain').send('Not found');
  });
  // Express knows an error handler by its four arguments.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    const error = (err && typeof err === 'object' ? err : {}) as RequestError;
    const given = Number(error.status || error.statusCode);
    const status = Number.isInteger(given) && given >= HTTP_CLIENT_ERROR && given < HTTP_STATUS_END ? given : HTTP_SERVER_ERROR;
    if (status < HTTP_SERVER_ERROR) {
      // Errors made by Express, its parsers and validate.ts say which are safe to show (`expose`).
      const shown = error.expose === true && typeof error.message === 'string' && error.message;
      const message = shown || (status === HTTP_NOT_FOUND ? 'Not found' : 'Bad request');
      const fields = error.expose === true ? fieldMessages(error.fields) : undefined;
      return res.status(status).json(fields ? { error: message, fields } : { error: message });
    }
    console.error(
      JSON.stringify({ msg: 'request_failed', method: req.method, path: req.path, status, error: String(error.message || err) }),
    );
    // A 500 is a bug, whose message may hold internals (a driver's error, an
    // address): never shown. Another 5xx a route threw on purpose (503 "not
    // available right now", 502 "the feed did not answer") is the answer.
    const shown = status !== HTTP_SERVER_ERROR && error.expose === true && typeof error.message === 'string' && error.message;
    if (shown) res.set(EXPOSED_HEADER, MARK_SET);
    return res.status(status).json({ error: shown || 'Something went wrong' });
  });
}
