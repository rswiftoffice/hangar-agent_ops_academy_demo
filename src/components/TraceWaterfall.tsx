import { motion } from 'framer-motion';

import { StatusBadge } from '@/components/StatusBadge';
import type { Span } from '@/lib/simulation';
import { cn } from '@/lib/utils';

interface Props {
  spans: Span[];
  totalMs: number;
  /** Draw the bars one after another (they appear at once when reduced motion is on). */
  animate?: boolean;
}

const STAGGER_S = 0.18;

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

/** OpenTelemetry-style spans as a waterfall: each bar starts where the span started. */
export function TraceWaterfall({ spans, totalMs, animate = true }: Props) {
  const scale = Math.max(totalMs, 1);
  return (
    <div className="flex flex-col gap-1 font-mono text-xs" role="list" aria-label="Trace spans">
      <div className="flex justify-between text-muted-foreground">
        <span>0 ms</span>
        <span>Total {formatMs(totalMs)}</span>
      </div>
      {spans.map((span, index) => {
        const left = (span.startMs / scale) * 100;
        const width = Math.max((span.durationMs / scale) * 100, 1.5);
        const failed = span.status === 'error';
        return (
          <div
            key={span.id}
            role="listitem"
            className="grid gap-1 rounded-md border bg-card px-3 py-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center sm:gap-3"
            title={Object.entries(span.attributes)
              .map(([key, value]) => `${key}=${value}`)
              .join('\n')}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate font-sans text-sm font-medium">{span.name}</span>
              <StatusBadge status={failed ? 'failed' : 'ok'} />
            </div>
            <div className="flex items-center gap-2">
              <div className="relative h-3 min-w-0 flex-1 rounded-sm bg-muted">
                <motion.div
                  className={cn('absolute inset-y-0 origin-left rounded-sm', failed ? 'bg-destructive' : 'bg-primary')}
                  style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                  initial={animate ? { scaleX: 0 } : false}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.35, delay: animate ? index * STAGGER_S : 0 }}
                />
              </div>
              <span className="w-16 shrink-0 text-right text-muted-foreground">{formatMs(span.durationMs)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
