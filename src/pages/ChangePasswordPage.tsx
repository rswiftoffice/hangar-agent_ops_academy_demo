import { useState, type FormEvent } from 'react';
import { KeyRoundIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { useChangePassword, useSession } from '@/api/session';
import { PageHeader } from '@/components/hangar/page-header';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';

export default function ChangePasswordPage() {
  const { data: user } = useSession();
  const change = useChangePassword();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const fields = change.error instanceof ApiError ? change.error.fields : {};
  const forced = Boolean(user?.mustChangePassword);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== repeat) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('');
          setNewPassword('');
          setRepeat('');
          toast.success('Password changed');
          navigate('/', { replace: true });
        },
      },
    );
  }

  return (
    <>
      <PageHeader
        title="Change password"
        description={forced ? 'Choose your own password before you continue.' : 'Choose a new password for your account.'}
        icon={KeyRoundIcon}
      />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>New password</CardTitle>
          <CardDescription>At least 12 characters, with a number or a special character.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="current-password">{forced ? 'One-off password from your admin' : 'Current password'}</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                aria-invalid={Boolean(fields.currentPassword)}
                required
              />
              {fields.currentPassword ? <p className="text-sm text-destructive">{fields.currentPassword}</p> : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-invalid={Boolean(fields.newPassword)}
                required
              />
              {fields.newPassword ? <p className="text-sm text-destructive">{fields.newPassword}</p> : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="repeat-password">Repeat the new password</Label>
              <Input
                id="repeat-password"
                type="password"
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                aria-invalid={mismatch}
                required
              />
              {mismatch ? <p className="text-sm text-destructive">The two passwords do not match.</p> : null}
            </div>
            {change.error && Object.keys(fields).length === 0 ? (
              <Alert variant="destructive">
                <AlertDescription>{change.error.message}</AlertDescription>
              </Alert>
            ) : null}
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? 'Saving…' : 'Change password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
