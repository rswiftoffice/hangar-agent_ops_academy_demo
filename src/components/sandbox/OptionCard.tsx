import type { ReactNode } from 'react';
import { CircleCheckIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

interface Props {
  selected: boolean;
  title: string;
  description: string;
  onSelect: () => void;
  children?: ReactNode;
}

/** One choice in a radio group, as a large tap target. */
export function OptionCard({ selected, title, description, onSelect, children }: Props) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-16 w-full flex-col gap-1 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected && 'border-primary bg-primary-soft',
      )}
    >
      <span className="flex items-center justify-between gap-2 font-medium">
        {title}
        {selected ? (
          <span className="flex items-center gap-1 text-xs font-medium text-primary">
            <CircleCheckIcon className="size-4" aria-hidden="true" /> Selected
          </span>
        ) : null}
      </span>
      <span className="text-sm text-muted-foreground">{description}</span>
      {children}
    </button>
  );
}
