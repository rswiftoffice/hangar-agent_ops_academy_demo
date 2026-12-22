// Hangar platform file: rewritten on every change, never edit it.
// Every call to the app's own server goes through apiFetch, from the app's
// API layer in src/api/ (typed with the zod schemas in shared/).

const SIGN_IN_PATH = '/sign-in';
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_UNAVAILABLE = 503;
const HTTP_NO_CONTENT = 204;
// During a deploy the old and the new server answer side by side for a short
// while. A page from the new build that reaches the old server for a route
// only the new one has gets the platform's "no such route" 404, marked by
// these headers. The same request is sent again after each pause below (the
// load balancer picks a server per request) when repeating it is safe: only a
// GET or HEAD. A write is never repeated: the 404 does not prove nothing ran
// (the app's own middleware, or a route that did work and passed the request
// on, may have run before the platform answered). The pauses add up to a few
// seconds: a route the new server removed on purpose answers its 404 soon after.
const BUILD_META = 'meta[name="hangar-build"]';
const BUILD_HEADER = 'X-Hangar-Build';
const NO_ROUTE_HEADER = 'X-Hangar-No-Route';
const MARK_SET = '1';
const REPEATABLE_METHODS = new Set(['GET', 'HEAD']);
const ROLLOUT_RETRY_PAUSES_MS = [300, 600, 900, 1200];
// The platform's error handler marks a 5xx a route threw on purpose
// (HttpError(503, ...)) with this header; its words are shown as they are.
const EXPOSED_HEADER = 'X-Hangar-Exposed';
// At most this many per-field messages are read from an error answer.
const MAX_FIELD_ERRORS = 50;

export const APP_STARTING_MESSAGE =
  'This app is still being set up. Please try again in a few minutes.';

/**
 * The server answered with an error status; `message` is its own words when it
 * sent any, and `fields` its message per form field (a 400 from parseInput on
 * the server), keyed by the field's name.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

/** Anything with a zod-style `parse`: checks an answer's shape before the page uses it. */
export interface ResponseSchema<T> {
  parse(data: unknown): T;
}

/** fetch's options plus `schema`, which checks and types the JSON answer. */
export interface ApiRequestInit<T = unknown> extends RequestInit {
  schema?: ResponseSchema<T>;
}

/** The app's database is not ready yet (the first minutes after going live). */
export class AppStartingError extends ApiError {
  constructor() {
    super(HTTP_UNAVAILABLE, APP_STARTING_MESSAGE);
    this.name = 'AppStartingError';
  }
}

function fieldMessages(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const fields: Record<string, string> = {};
  for (const [name, message] of Object.entries(value).slice(0, MAX_FIELD_ERRORS)) {
    if (typeof message === 'string') fields[name] = message;
  }
  return fields;
}

/** The server's own message and field messages, when its answer is JSON with an `error` text. */
async function errorBody(response: Response): Promise<{ message: string; fields: Record<string, string> } | null> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body) {
      const { error, fields } = body as { error: unknown; fields?: unknown };
      if (typeof error === 'string' && error) return { message: error, fields: fieldMessages(fields) };
    }
  } catch {
    // Not JSON: the caller falls back to the status text.
  }
  return null;
}

async function apiError(response: Response): Promise<ApiError> {
  const body = await errorBody(response);
  if (body) return new ApiError(response.status, body.message, body.fields);
  return new ApiError(response.status, response.statusText || `Request failed (${response.status})`);
}

/**
 * A 503 is the start-up answer, in whatever language the app's middleware
 * wrote it, unless the platform marked it as a route's deliberate
 * `HttpError(503, ...)` (X-Hangar-Exposed): that one is shown in its own
 * words. The words are never compared, only the header is read.
 */
async function unavailableError(response: Response): Promise<ApiError> {
  if (response.headers.get(EXPOSED_HEADER) === MARK_SET) {
    const body = await errorBody(response);
    if (body) return new ApiError(response.status, body.message, body.fields);
  }
  return new AppStartingError();
}

/** The answer came from a server of another build that has no such route (a deploy in progress). */
function answeredByOtherBuild(response: Response, method: string): boolean {
  if (response.status !== HTTP_NOT_FOUND || response.headers.get(NO_ROUTE_HEADER) !== MARK_SET) return false;
  if (!REPEATABLE_METHODS.has(method)) return false;
  const serverBuild = response.headers.get(BUILD_HEADER);
  const pageBuild = document.querySelector<HTMLMetaElement>(BUILD_META)?.content;
  return Boolean(serverBuild && pageBuild && serverBuild !== pageBuild);
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** fetch, sent again while a server of another build answers that it has no such route. */
async function fetchThroughRollout(path: string, init: RequestInit): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  let response = await fetch(path, init);
  for (const ms of ROLLOUT_RETRY_PAUSES_MS) {
    if (!answeredByOtherBuild(response, method)) break;
    await pause(ms);
    response = await fetch(path, init);
  }
  return response;
}

/**
 * Calls the app's own server (same origin, cookies included) and returns the
 * JSON answer, checked by `schema` when one is given. A 401 sends the browser
 * to the sign-in page, a 503 throws AppStartingError (or an ApiError with the
 * route's own words when the platform marked it as a deliberate HttpError),
 * any other error status throws ApiError. A route the answering server does
 * not have yet during a deploy is asked again for a few seconds (a GET or
 * HEAD only; a write is never repeated).
 */
export async function apiFetch<T>(path: string, init: ApiRequestInit<T> = {}): Promise<T> {
  const { schema, ...request } = init;
  const headers = new Headers(request.headers);
  if (request.body !== undefined && !(request.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  const response = await fetchThroughRollout(path, { ...request, headers, credentials: 'same-origin' });
  if (response.status === HTTP_UNAUTHORIZED) {
    if (window.location.pathname !== SIGN_IN_PATH) {
      window.location.assign(SIGN_IN_PATH);
    }
    throw await apiError(response);
  }
  if (response.status === HTTP_UNAVAILABLE) {
    throw await unavailableError(response);
  }
  if (!response.ok) {
    throw await apiError(response);
  }
  if (response.status === HTTP_NO_CONTENT) {
    return undefined as T;
  }
  const data: unknown = await response.json();
  return schema ? schema.parse(data) : (data as T);
}
