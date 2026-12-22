// Hangar platform file: rewritten on every change, never edit it.
// Checks what a request sent against a zod schema from shared/ before a route
// uses it. A bad request answers 400 with one message per field (Hangar's
// error handler sends them), which apiFetch in the browser reads as
// ApiError.fields.
import type { ZodType } from 'zod';

const HTTP_BAD_REQUEST = 400;
const MAX_FIELD_ERRORS = 20;
const DEFAULT_MESSAGE = 'Some fields are not valid.';
// The key for a problem with the whole value rather than one field.
const WHOLE_VALUE = '_';

/** An error a route throws on purpose: its status and message are shown to the caller. */
export class HttpError extends Error {
  readonly status: number;
  readonly expose = true;
  readonly fields?: Record<string, string>;

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.fields = fields;
  }
}

/**
 * The value checked and typed by `schema`, or an HttpError(400) naming each
 * field that is wrong. Use it for req.body, req.query and req.params:
 * `const input = parseInput(NewRequest, req.body);`
 */
export function parseInput<T>(schema: ZodType<T>, value: unknown, message: string = DEFAULT_MESSAGE): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues.slice(0, MAX_FIELD_ERRORS)) {
    const key = issue.path.map(String).join('.') || WHOLE_VALUE;
    if (!(key in fields)) fields[key] = issue.message;
  }
  throw new HttpError(HTTP_BAD_REQUEST, message, fields);
}
