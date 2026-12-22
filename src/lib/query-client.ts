// Hangar platform file: rewritten on every change, never edit it.
// The one TanStack Query client every page shares (src/main.tsx provides it).
// The app's own queries and mutations live in src/api/.
import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api';

// How long fetched data counts as fresh before a page refetches it.
const STALE_MS = 30_000;
// Failed attempts retried after the first: a server error or no answer only;
// a 4xx (signed out, not allowed, not valid) is the answer and is never retried.
const MAX_RETRIES = 2;
const HTTP_SERVER_ERROR = 500;

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < HTTP_SERVER_ERROR) return false;
  return failureCount < MAX_RETRIES;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: STALE_MS, retry: shouldRetry, refetchOnWindowFocus: false },
    // A write is never repeated on its own: the person decides to try again.
    mutations: { retry: false },
  },
});
