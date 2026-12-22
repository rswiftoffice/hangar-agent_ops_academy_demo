// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import * as React from 'react';
import { InboxIcon, type LucideIcon } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  /** What to do next, in one sentence. */
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** The button that fixes the emptiness, e.g. "Add the first request". */
  action?: React.ReactNode;
}

/** Shown instead of an empty list or table: what is missing and how to add it. */
export function EmptyState({ title, description, icon: Icon = InboxIcon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-medium">{title}</p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
