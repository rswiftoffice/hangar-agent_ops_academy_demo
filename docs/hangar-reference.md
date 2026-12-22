# More rules (Hangar)

Hangar writes this file on every change: never edit it. Tags after a rule: see the root `AGENTS.md`.

## Data the database guards
- Each value fits its column before it reaches a query (body, path and query): an id or whole number for an `integer`/`serial` column at most 2147483647, a date real and in a sane range (1900 to 2100, or the app's own rule), text with a length cap and no NUL character (`\u0000`). A bad value is a 400 with a message, never a 500 from the database. (review)
- Every `pg` `Pool` gets `pool.on('error', ...)` where it is created; it logs and the pool replaces the connection. Without it a dropped idle connection (a restart, failover or idle timeout) ends the whole process. (check, review)
- A rule about stored data (one active loan per item, no overlapping bookings, an end after its start) is enforced by the database as well as the code: a unique constraint or partial unique index, a `CHECK`, an exclusion constraint for overlapping ranges (`btree_gist`, `EXCLUDE USING gist (room_id WITH =, tsrange(starts_at, ends_at) WITH &&)`); on MySQL the insert transaction locks the parent row `FOR UPDATE` first. (review)
  - Add it at start-up so it is safe to run again (`IF NOT EXISTS`, or only when `pg_constraint` has no row of that name), inside a savepoint when stored rows could break it, so start-up logs a warning and goes on.
  - The app keeps its own check for a clear message and answers the database's refusal (`23505`, `23P01`, `23514`) with a 400 or 409, never a 500.
- Sign-in failures are counted in one atomic statement (`INSERT ... ON CONFLICT ... DO UPDATE SET failures = failures + 1 RETURNING failures`), never read then written; the count starts again once the window passes; the admin's failures count per user name and client address, so nobody elsewhere can lock the owner out; a per-address limit on sign-in counts only failures (`skipSuccessfulRequests: true`). (review)
- Without a sign-in per person (one shared login, or none), the admin can cancel, edit or delete any record, sample rows included, so no record is ever stuck. (review)
- The sample-data seed runs inside the schema's advisory-locked transaction, before the lock is released, never after it: 2 copies start at once. (review)
- A failed schema step never reports ready: keep the "still being set up" answer and retry, or exit non-zero. (review)
- A transaction that touches a parent and its children locks the parent row first (`FOR UPDATE`), then the children, in every path; opposite orders deadlock. (review)
- Never turn off certificate checks (`rejectUnauthorized: false`); TLS comes from `DATABASE_URL` as the platform sets it. (review)
- The admin page never disables, deletes or demotes the last active admin, and an admin never disables or demotes themselves. (review)

## Chat bots (Telegram and similar)
- Webhooks, never long polling. A polling bot (`bot.launch()` without a `webhook` option, `polling: true`, `startPolling`, a `getUpdates` loop, `run_polling`, `start_polling`) conflicts between this app's 2 or more copies and cannot answer the health check. (check, review)
- The bot is a route on the app's own Express server (`app.listen` on `PORT`, `GET /health`). At start-up register `APP_URL` + `/telegram/webhook` with `setWebhook` and a `secret_token` (an HMAC of `JWT_SECRET`, so every copy computes the same one; the call is safe to repeat). (check, review)
- `POST /telegram/webhook` returns 403 unless the `X-Telegram-Bot-Api-Secret-Token` header matches, then hands `req.body` to the bot (`handleUpdate` or `processUpdate`). (check, review)
- The token is `TELEGRAM_BOT_TOKEN`. A missing third-party key never crashes start-up: the app says it is not connected and Hangar asks the owner for the key in a card.
- A chat bot that serves no web page (a verified webhook plus `GET /health` only) has no web sign-in: its admin commands work only for the allow-listed numeric chat user IDs in its settings. (review)

## Outside services
- Outside services (email, text messages, WhatsApp, chat tools, calendars, payments) are optional: the app starts and works without them, shows an admin plainly which are not connected, and uses only a service the owner agreed to (only the services the request implies; never a channel nobody asked for).
- A missing key for one never crashes start-up; Hangar asks the owner for it in a card.

## Phone camera (barcode or QR scanning, photos)
- The browser asks permission, and the camera works only on HTTPS (Hangar apps are).
- `BarcodeDetector` is not in Safari on iPhone: scan with a pinned decoding library from npm, self-hosted (`BarcodeDetector` only as an optional fast path).
- Prefer `<input type="file" accept="image/*" capture="environment">` for plain photos.
- Every scan screen has a text field to type the code by hand.
- The summary says all of that in plain words.

## PDF or print export
- It handles more rows than fit one page. A print stylesheet repeats the table header (`thead { display: table-header-group }`), avoids splitting a row and breaks pages between sections.
- A server PDF uses one pinned library, adds pages when a row would pass the bottom margin and repeats the header.
- The summary names the method (a PDF made by the app, or the browser's print window and Save as PDF).
