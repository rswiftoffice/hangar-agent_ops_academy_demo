// The app's own server code. Hangar's server/index.ts calls registerApp(app)
// once the security headers, GET /health and the same-origin guard are in
// place, and serves the built React app after it.
// Postgres only backs sign-in (accounts and lockout counters); the lessons and
// the simulation run in the browser.
import express, { type Express } from 'express';

import { isDatabaseReady } from './db/pool.js';
import { startDatabase } from './db/schema.js';
import { sessionRouter } from './routes/session.js';
import { usersRouter } from './routes/users.js';

const JSON_BODY_LIMIT = '20kb';
const STARTING_MESSAGE = 'This app is still being set up. Please try again in a few minutes.';

export default async function registerApp(app: Express): Promise<void> {
  app.use('/api', express.json({ limit: JSON_BODY_LIMIT }));
  app.use('/api', (req, res, next) => {
    if (!isDatabaseReady()) {
      res.status(503).json({ error: STARTING_MESSAGE });
      return;
    }
    next();
  });
  app.use('/api/session', sessionRouter);
  app.use('/api/admin/users', usersRouter);
  startDatabase();
}
