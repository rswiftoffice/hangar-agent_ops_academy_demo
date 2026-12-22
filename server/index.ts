// Hangar platform file: rewritten on every change, never edit it.
// The app's own server code starts in server/app.ts (registerApp). Hangar's
// build compiles server/**/*.ts to JavaScript beside the source, so './app.js'
// is server/app.ts compiled (or the app's own server/app.js, in an app built
// before the server was TypeScript).
// The server listens before the app registers, so GET /health answers while
// the app's own start-up work (waiting for its database) is still running.
import express from 'express';
import { applyPlatformMiddleware, mountSpa, finishRoutes } from './hangar/platform.js';
// An app made before the TypeScript server has a JavaScript server/app.js,
// which has no types: the type report would otherwise list this line for
// every such app, and nothing the app can change fixes it.
// @ts-ignore TS7016
import registerApp from './app.js';

const DEFAULT_PORT = 8080;
const port = Number(process.env.PORT) || DEFAULT_PORT;
const app = express();
applyPlatformMiddleware(app);
app.listen(port, () => console.log(JSON.stringify({ msg: 'listening', port })));
await registerApp(app);
mountSpa(app);
finishRoutes(app);
