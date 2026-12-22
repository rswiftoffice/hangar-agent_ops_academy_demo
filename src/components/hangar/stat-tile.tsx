// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import * as React from 'react';
import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

const TONE_CLASSES: Record<StatTone, string> = {
  default: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-destructive-soft text-destructive',
  info: 'bg-info-soft text-info',
};

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  /** A short line under the value, e.g. "since Monday". */
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
}

/** One number in a summary row ("12 open", "2 overdue"). Put several in a grid. */
export function StatTile({ label, value, hint, icon: Icon, tone = 'default' }: StatTileProps) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm">
      {Icon ? (
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', TONE_CLASSES[tone])}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}
