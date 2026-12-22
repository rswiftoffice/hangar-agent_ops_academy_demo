// The admin's People page: the account list and the changes an admin can make.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api';
import {
  ManagedUser,
  OneOffPassword,
  SampleRemoval,
  type NewUser,
  type SetDisabled,
} from '@shared/users';

export const usersKey = ['admin-users'] as const;

export function useUsers() {
  return useQuery({
    queryKey: usersKey,
    queryFn: () => apiFetch('/api/admin/users', { schema: z.array(ManagedUser) }),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewUser) =>
      apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(input), schema: OneOffPassword }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}

export function useSetDisabled() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: SetDisabled & { id: number }) =>
      apiFetch(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(input), schema: ManagedUser }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}

export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/admin/users/${id}/reset-password`, { method: 'POST', schema: OneOffPassword }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}

export function useRemoveSampleData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/api/admin/users/sample', { method: 'DELETE', schema: SampleRemoval }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}
