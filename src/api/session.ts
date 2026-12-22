// The app's API layer for signing in (yours to change). Pages never call
// apiFetch or fetch themselves: each resource has one file here with its query
// key, its queries (useQuery) and its changes (useMutation), typed and checked
// by the schemas in shared/.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api';
import { SessionUser, type ChangePasswordRequest, type SignInRequest } from '@shared/session';

export const sessionKey = ['session'] as const;

/** Who is signed in: null when nobody is. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: () => apiFetch('/api/session', { schema: SessionUser.nullable() }),
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignInRequest) =>
      apiFetch('/api/session', { method: 'POST', body: JSON.stringify(input), schema: SessionUser }),
    onSuccess: (user) => queryClient.setQueryData(sessionKey, user),
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChangePasswordRequest) =>
      apiFetch('/api/session/password', { method: 'POST', body: JSON.stringify(input), schema: SessionUser }),
    onSuccess: (user) => queryClient.setQueryData(sessionKey, user),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>('/api/session', { method: 'DELETE' }),
    // Nothing fetched for the person who left may show to the next one.
    onSuccess: () => queryClient.clear(),
  });
}
