// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import * as React from 'react';
import { CircleAlertIcon, LoaderCircleIcon } from 'lucide-react';

import { AppStartingError, APP_STARTING_MESSAGE } from '@/lib/api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const DEFAULT_SKELETON_ROWS = 3;

export interface LoadingProps {
  /** Read out by screen readers, in the app's language. */
  label?: string;
  rows?: number;
}

/** Placeholder rows while data loads. */
export function Loading({ label = 'Loading', rows = DEFAULT_SKELETON_ROWS }: LoadingProps) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

export interface ErrorStateProps {
  error: unknown;
  /** Title of a real failure, in the app's language. */
  title?: string;
  /** Shows a retry button when given. */
  onRetry?: () => void;
  retryLabel?: string;
  /** The calm start-up message, in the app's language. */
  startingMessage?: string;
}

/**
 * What a page shows when loading failed. While the app's database is still
 * being set up it shows the calm start-up message, never a red error.
 */
export function ErrorState({
  error,
  title = 'Something went wrong',
  onRetry,
  retryLabel = 'Try again',
  startingMessage = APP_STARTING_MESSAGE,
}: ErrorStateProps) {
  if (error instanceof AppStartingError) {
    return (
      <div role="status" className="flex items-center gap-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        <span>{startingMessage}</span>
      </div>
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
