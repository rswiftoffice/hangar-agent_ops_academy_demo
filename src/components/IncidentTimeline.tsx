import { useEffect, useState } from 'react';
import { InfoIcon, LightbulbIcon } from 'lucide-react';

import { StatusBadge } from '@/components/StatusBadge';
import { TraceWaterfall } from '@/components/TraceWaterfall';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import type { Incident, IncidentEvent } from '@/lib/chaos';

const MIN_GAP_MS = 450;
const MAX_GAP_MS = 1000;
const REPLAY_SPEEDUP = 3;

function gapBefore(events: IncidentEvent[], index: number): number {
  const real = events[index].atMs - events[index - 1].atMs;
  return Math.min(MAX_GAP_MS, Math.max(MIN_GAP_MS, real / REPLAY_SPEEDUP));
}

function LevelBadge({ level }: { level: IncidentEvent['level'] }) {
  if (level === 'error') return <StatusBadge status="failed" label="Error" />;
  if (level === 'warning') return <StatusBadge status="warning" />;
  if (level === 'success') return <StatusBadge status="ok" label="Contained" />;
  return (
    <Badge variant="info">
      <InfoIcon aria-hidden="true" /> Info
    </Badge>
  );
}

function formatClock(ms: number): string {
  return `+${(ms / 1000).toFixed(1)} s`;
}

interface Props {
  incident: Incident;
}

/** Replays an incident event by event. Mount it with a key so a new incident starts from the top. */
export function IncidentTimeline({ incident }: Props) {
  const [shown, setShown] = useState(1);
  const total = incident.events.length;
  const done = shown >= total;

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setShown((count) => count + 1), gapBefore(incident.events, shown));
    return () => clearTimeout(timer);
  }, [done, shown, incident.events]);

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-2" aria-label="Incident timeline" aria-live="polite">
        {incident.events.slice(0, shown).map((event, index) => {
          const latest = index === shown - 1 && !done;
          return (
            <li key={`${event.atMs}-${event.title}`} className="flex gap-3 rounded-lg border bg-card p-3">
              <span className="relative mt-1.5 flex size-2.5 shrink-0" aria-hidden="true">
                {latest ? <span className="absolute inline-flex size-full rounded-full bg-primary opacity-75 motion-safe:animate-ping" /> : null}
                <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{formatClock(event.atMs)}</span>
                  <LevelBadge level={event.level} />
                  <span className="text-sm font-medium">{event.title}</span>
                </div>
                <p className="text-sm text-muted-foreground">{event.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {done ? (
        <>
          <TraceWaterfall spans={incident.spans} totalMs={Math.max(incident.totalMs, 1)} />
          <Alert variant={incident.contained ? 'success' : 'warning'}>
            <LightbulbIcon aria-hidden="true" />
            <AlertTitle>{incident.contained ? 'What you learned: the safeguard held' : 'What you learned: nothing stopped it'}</AlertTitle>
            <AlertDescription>{incident.lesson}</AlertDescription>
          </Alert>
        </>
      ) : null}
    </div>
  );
}
