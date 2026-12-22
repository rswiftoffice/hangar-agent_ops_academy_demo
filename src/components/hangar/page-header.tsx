// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import * as React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface PageHeaderProps {
  /** The page title: the page's one <h1>. */
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Buttons on the right, e.g. the page's main action. */
  actions?: React.ReactNode;
}

/** A page's title row: icon, title, one-line description and the main actions. */
export function PageHeader({ title, description, icon: Icon, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1>{title}</h1>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
