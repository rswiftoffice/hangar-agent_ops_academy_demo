// The one place that decides how a status looks: a colour, an icon and a word,
// so status is never shown by colour alone.
import { CircleCheckIcon, CircleMinusIcon, CircleXIcon, LoaderCircleIcon, TriangleAlertIcon, type LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

export type Status = 'ok' | 'warning' | 'failed' | 'skipped' | 'running';

const STATUS_VIEW: Record<Status, { label: string; variant: 'success' | 'warning' | 'destructive' | 'muted' | 'info'; icon: LucideIcon }> = {
  ok: { label: 'OK', variant: 'success', icon: CircleCheckIcon },
  warning: { label: 'Warning', variant: 'warning', icon: TriangleAlertIcon },
  failed: { label: 'Failed', variant: 'destructive', icon: CircleXIcon },
  skipped: { label: 'Skipped', variant: 'muted', icon: CircleMinusIcon },
  running: { label: 'Running', variant: 'info', icon: LoaderCircleIcon },
};

export function statusIcon(status: Status): LucideIcon {
  return STATUS_VIEW[status].icon;
}

export function StatusBadge({ status, label }: { status: Status; label?: string }) {
  const view = STATUS_VIEW[status];
  const Icon = view.icon;
  return (
    <Badge variant={view.variant}>
      <Icon className={status === 'running' ? 'animate-spin' : undefined} aria-hidden="true" />
      {label ?? view.label}
    </Badge>
  );
}
