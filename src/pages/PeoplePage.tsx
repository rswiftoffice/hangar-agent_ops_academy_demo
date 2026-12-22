import { useState } from 'react';
import { PlusIcon, UsersIcon } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/api/session';
import { useRemoveSampleData, useResetPassword, useSetDisabled, useUsers } from '@/api/users';
import { ConfirmButton } from '@/components/people/ConfirmButton';
import { NewUserDialog } from '@/components/people/NewUserDialog';
import { OneOffPasswordDialog } from '@/components/people/OneOffPasswordDialog';
import { ErrorState, Loading } from '@/components/hangar/data-states';
import { EmptyState } from '@/components/hangar/empty-state';
import { PageHeader } from '@/components/hangar/page-header';
import { SampleBadge } from '@/components/hangar/sample-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ManagedUser, OneOffPassword } from '@shared/users';

const DATE_FORMAT = new Intl.DateTimeFormat('en-SG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Singapore',
});

function accountStatus(user: ManagedUser): { label: string; variant: 'success' | 'warning' | 'muted' } {
  if (user.disabled) return { label: 'Disabled', variant: 'muted' };
  if (user.mustChangePassword) return { label: 'Must change password', variant: 'warning' };
  return { label: 'Active', variant: 'success' };
}

export default function PeoplePage() {
  const { data: me } = useSession();
  const { data: users, error, isPending, refetch } = useUsers();
  const setDisabled = useSetDisabled();
  const reset = useResetPassword();
  const removeSamples = useRemoveSampleData();
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<OneOffPassword | null>(null);
  const isAdmin = me?.role === 'admin';

  if (me && !isAdmin) {
    return (
      <>
        <PageHeader title="People" icon={UsersIcon} />
        <EmptyState title="Only the admin can manage accounts" description="Ask the admin if you need a change." />
      </>
    );
  }

  const hasSamples = users?.some((user) => user.isSample) ?? false;

  return (
    <>
      <PageHeader
        title="People"
        description="Add learners, disable accounts and reset passwords."
        icon={UsersIcon}
        actions={
          <>
            {hasSamples ? (
              <ConfirmButton
                label="Remove sample data"
                title="Remove sample data?"
                description="This removes the example learner. Your own entries stay."
                confirmLabel="Remove"
                onConfirm={() =>
                  removeSamples.mutate(undefined, {
                    onSuccess: () => toast.success('Sample data removed'),
                    onError: (e) => toast.error(e.message),
                  })
                }
              />
            ) : null}
            <Button onClick={() => setAdding(true)}>
              <PlusIcon /> Add learner
            </Button>
          </>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : isPending ? (
            <Loading label="Loading accounts" />
          ) : users.length === 0 ? (
            <EmptyState
              title="No accounts yet"
              description="Add a learner to give them access."
              action={<Button onClick={() => setAdding(true)}>Add learner</Button>}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last sign-in (Singapore time)</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const status = accountStatus(user);
                  const isLearner = user.role === 'learner';
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        {user.username} {user.isSample ? <SampleBadge /> : null}
                      </TableCell>
                      <TableCell>{user.role === 'admin' ? 'Admin' : 'Learner'}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        {!user.hasPassword ? <span className="ml-2 text-xs text-muted-foreground">No password set</span> : null}
                      </TableCell>
                      <TableCell>{user.lastSignInAt ? DATE_FORMAT.format(new Date(user.lastSignInAt)) : 'Never'}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-1">
                          {isLearner ? (
                            <>
                              <ConfirmButton
                                label="Reset password"
                                title={`Reset the password for ${user.username}?`}
                                description="Their current password stops working. You get a new one-off password to pass on, and they choose their own at next sign-in."
                                confirmLabel="Reset password"
                                disabled={reset.isPending}
                                onConfirm={() =>
                                  reset.mutate(user.id, {
                                    onSuccess: setShown,
                                    onError: (e) => toast.error(e.message),
                                  })
                                }
                              />
                              {user.disabled ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={setDisabled.isPending || !user.hasPassword}
                                  title={user.hasPassword ? undefined : 'Reset the password first'}
                                  onClick={() =>
                                    setDisabled.mutate(
                                      { id: user.id, disabled: false },
                                      { onError: (e) => toast.error(e.message) },
                                    )
                                  }
                                >
                                  Enable
                                </Button>
                              ) : (
                                <ConfirmButton
                                  label="Disable"
                                  title={`Disable ${user.username}?`}
                                  description="They cannot sign in until you enable the account again."
                                  confirmLabel="Disable"
                                  disabled={setDisabled.isPending}
                                  onConfirm={() =>
                                    setDisabled.mutate(
                                      { id: user.id, disabled: true },
                                      { onError: (e) => toast.error(e.message) },
                                    )
                                  }
                                />
                              )}
                            </>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <NewUserDialog open={adding} onOpenChange={setAdding} onCreated={setShown} />
      <OneOffPasswordDialog result={shown} onClose={() => setShown(null)} />
    </>
  );
}
