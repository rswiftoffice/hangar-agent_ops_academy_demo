// One JSON object per line on stdout; the platform collects it. Never pass a
// password, token or session id in `fields`.
type Level = 'info' | 'warn' | 'error';

export interface AuditContext {
  requestId: string;
  ip: string;
}

export function logEvent(event: string, fields: Record<string, unknown> = {}, level: Level = 'info'): void {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
}
