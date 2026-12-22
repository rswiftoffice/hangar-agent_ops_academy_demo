import { CheckIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

interface Props {
  steps: readonly string[];
  current: number;
  onSelect: (index: number) => void;
}

/** Four steps on a wide screen; "Step 2 of 4" with a progress line on a phone. */
export function StepBar({ steps, current, onSelect }: Props) {
  const percent = ((current + 1) / steps.length) * 100;
  return (
    <nav aria-label="Sandbox steps">
      <div className="flex flex-col gap-2 md:hidden">
        <p className="text-sm font-medium">
          Step {current + 1} of {steps.length}: <span className="text-muted-foreground">{steps[current]}</span>
        </p>
        <div className="h-1.5 w-full rounded-full bg-muted" role="presentation">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ol className="hidden gap-2 md:grid md:grid-cols-4">
        {steps.map((label, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li key={label}>
              <button
                type="button"
                disabled={index > current}
                onClick={() => onSelect(index)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg border bg-card px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60',
                  active && 'border-primary bg-primary-soft font-medium',
                  done && 'hover:bg-accent',
                )}
              >
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs',
                    active && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {done ? <CheckIcon className="size-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <span className="truncate">{label}</span>
                {done ? <span className="sr-only">(done)</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
