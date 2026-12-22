// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { ErrorState } from '@/components/hangar/data-states';

export interface RouteErrorProps {
  /** Title of the failure, in the app's language. */
  title?: string;
  retryLabel?: string;
}

/**
 * What a route shows instead of a blank page when its page throws while
 * rendering (a data router's `errorElement`): the calm start-up message while
 * the database is being set up, otherwise the error and a reload button.
 */
export function RouteError({ title, retryLabel }: RouteErrorProps) {
  const error = useRouteError();
  const shown = isRouteErrorResponse(error) ? new Error(error.statusText || `Error ${error.status}`) : error;
  return (
    <main className="mx-auto w-full max-w-3xl p-4">
      <ErrorState error={shown} title={title} retryLabel={retryLabel} onRetry={() => window.location.reload()} />
    </main>
  );
}
