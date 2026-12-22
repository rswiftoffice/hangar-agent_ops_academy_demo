# Server rules (Hangar)

Hangar writes this file on every change: never edit it. Tags after a rule: see the root `AGENTS.md`.

## Layout
- One layout for every app. The server: `server/app.ts` -> `server/routes/` (HTTP only, input checked with `parseInput`) -> `server/services/` (logic) -> `server/db/` (data), helpers in `server/lib/`; `shared/<resource>.ts` (zod schemas and their types for every request and answer, used by both sides). Dependencies point one way; `src/` and `server/` share only `shared/`. The browser's layout is in `src/AGENTS.md`. (review)
- `registerApp` in `server/app.ts` returns quickly (slow start-up work runs in the background) and puts every API route under `/api/`.
- Server code is ES modules: `import` with the `.js` extension on relative paths (the `.ts` file once compiled), never `require`. (check)
- Each request body and answer is a zod schema in `shared/<resource>.ts` with `z.infer` types beside it (the server imports it by its relative `.js` path). Check input with `parseInput(schema, req.body)` from `server/hangar/validate.ts` (400 with a message per field); throw `HttpError` for a refusal the person should read.
- Server packages and `zod` go in `dependencies`. Nothing in `shared/` is secret. (check)
- Keep files under about 500 lines; split by responsibility, not arbitrarily. (review)

## Input and data
- Validate and sanitise every input that crosses a trust boundary (body, query, path params). Parameterise every SQL query. (review)
- The app creates its schema and seed at start-up: idempotent DDL plus seed-if-empty, in one advisory-locked transaction (2 or more copies start at once).
- Start-up never destroys data: no `DROP COLUMN`, `DROP TABLE`, `TRUNCATE` or `DELETE` without a `WHERE`, even when the owner asks to remove a field. (check)
  - Removing a field means the code stops using it; the column and its values stay (expand, then contract), so an earlier version still works.
  - The summary says in plain words that the old values are kept, hidden.
- Database guards (column limits, constraints, pool errors, lockouts, admin override): `docs/hangar-reference.md`. (check, review)
- Create every column the code uses with `ADD COLUMN IF NOT EXISTS` (not only in `CREATE TABLE IF NOT EXISTS`), so an older or restored version's existing table gets its columns.
- With a database, ship realistic sample data: one seed module, each table seeded only while empty, skipped when `SEED_SAMPLE_DATA=false`. Extend it in the same change as any new table or required column.
- A data file the owner attached and asked to use is real data: kept in `data/` as is (never retyped), loaded once while its table is empty, never marked as sample.
- The filesystem is ephemeral and not shared across the app's 2+ replicas: a file on one replica's disk is invisible to the others and gone on the next deploy or restart. Never persist a user-uploaded or user-generated file to local disk. (check)
  - Small files: their bytes in the database (`bytea`/`BLOB`) if the app has one.
  - Otherwise, when file storage is turned on: the app's own storage (`FILES_BUCKET`, `FILES_PREFIX`, the app's own role, no access keys). When it is off, say so rather than writing to disk.
- Messages the pages show (validation errors, refusals) follow the pages' language rule.

## While the database is not reachable yet
- `GET /health` still answers 200, the React app loads, and every `/api` route that needs the database answers 503 with "This app is still being set up. Please try again in a few minutes." (one middleware on `/api`). Pages show that sentence calmly through `ErrorState`, never an error that blames the visitor. Retry the database in the background. (review)

## Sign-in and accounts
- Sign-in by username and password is required unless the owner asked for a public page in their own words ("public", "anyone with the link", "without logging in", "for visitors"). Never open a page on your own judgement. (check, review)
- People's names, contact details, schedules and locations count as personal data: a roster or directory is never public unless asked. When unsure, keep it signed-in and say it can be made public on request. (review)
- A form the owner asked to be open (an anonymous feedback form) stays open; a page listing its answers needs sign-in. (review)
- Everything except `GET /health`, the sign-in page and its assets, and secret-checked machine endpoints (webhooks) needs a signed-in session. The built React app (`index.html`, `/assets/*`) is public and holds no data: guard every `/api` route except sign-in (`POST`/`GET /api/session`) and the public routes the owner asked for with one `requireSession` middleware answering 401 JSON, never a page-wide `app.use` guard (the browser's route guard is navigation only). (review)
- The admin account comes from `ADMIN_USERNAME`/`ADMIN_PASSWORD` (never the app's own login variables), created at start-up with its hash reset from the variable on every start. No default password ever. (check, review)
- Passwords: `crypto.scrypt` plus a per-user salt. Throttle repeated failures (3 per username per 15 minutes, IM8 as-4). (review)
- Seeded sample people have no usable password: sign-in disabled until the admin enables each one and sets a password on the admin page.
- Never create an account with a known, guessable or shared starting password (a literal, one built from a literal, one equal to or derived from the user name, a shared sample or temporary password), not even one that must be changed at first sign-in (IM8 as-15, ac-6). (review)
- Other people get their account only from the admin, on the admin page, which sets that person's password and shows it once to the admin to hand over; the person changes it after signing in. (review)
- No page lets whoever signs in first choose the first password of an existing user name without a secret (an unset or empty password the first visitor fills in, a "set your password at first login" page): that claims the account. (check, review)
- A chat bot that serves no web page: `docs/hangar-reference.md`.

## Cookies and cross-site requests
- Auth in a cookie (a session cookie, or a JWT in a cookie): the cookie is `HttpOnly` + `Secure` + `SameSite=Lax` (or `Strict`). (review)
- Then one `app.use` middleware, before the routes, 403s a cross-site POST/PUT/PATCH/DELETE: `Sec-Fetch-Site`, when sent, alone decides (only `same-origin`/`none` pass); without it, a matching `Origin`; neither header passes (not a browser). Set `trust proxy`. (review)
- Not required with no auth, or a bearer token from an `Authorization` header only. Never the deprecated `csurf` package.

## Public write routes
A write route anyone can call without signing in (a public registration, sign-up, feedback or contact form; not a webhook that verifies its own secret or signature header) is protected against abuse; the no-cookie CSRF exemption does not cover it. (check, review)
- (a) A pinned per-client rate limit: `express-rate-limit`, keyed by `req.ip`, `app.set('trust proxy', 1)` before it, 429 on excess. Its store is per copy, so a hard cap (a 200-person limit) is enforced in the database inside the insert transaction.
- (b) The same-origin middleware on it, rejecting a request with neither `Sec-Fetch-Site` nor `Origin`; where it fits, a stateless per-form token (HMAC over a nonce and timestamp, key derived from `JWT_SECRET`, in a hidden field, 403 when missing, forged or older than an hour).
- (c) A small body-size cap, and a length and format for every field.
- The summary says plainly the form is public and protected, never that it cannot be abused.

## Jobs, outside services and time
- Scheduled work runs in-process (`node-cron` or `setInterval`) or through an authenticated route of the app; never from CI jobs, which cannot reach the database.
- Every scheduled or background job records each run (when, worked or not, a plain reason on failure) in the database; the admin page shows the latest result in plain words. A cross-copy guard (advisory lock or unique claim) means two copies never send twice.
- Outside services (email, text messages, WhatsApp, chat tools, calendars, payments): `docs/hangar-reference.md`.
- Dates and times are Singapore time (`Asia/Singapore`) unless the owner asks otherwise, computed explicitly in that zone in code (never from the server's clock) and never described with a "server clock, double-check" caveat. Each cut-off or schedule is one named constant or function. (review)

## Dockerfile and CI
- Hangar builds this app with its own Dockerfile (install scripts off, the server's TypeScript compiled, `vite build`, a slim runtime with the server's dependencies, the compiled server and the built app). Never add a Dockerfile. A server package that needs an install script (`bcrypt`, `sharp`, `prisma`) cannot work here.
- A `.gitlab-ci.yml` is optional developer feedback (tests, lint), not the deploy pipeline. Never add docker-compose, Kubernetes or Terraform files.
