import { useState, type FormEvent } from 'react';

import { useCreateUser } from '@/api/users';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';
import type { OneOffPassword } from '@shared/users';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (result: OneOffPassword) => void;
}

export function NewUserDialog({ open, onOpenChange, onCreated }: Props) {
  const create = useCreateUser();
  const [username, setUsername] = useState('');
  const fields = create.error instanceof ApiError ? create.error.fields : {};

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate(
      { username },
      {
        onSuccess: (result) => {
          setUsername('');
          create.reset();
          onOpenChange(false);
          onCreated(result);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) create.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Add a learner</DialogTitle>
            <DialogDescription>
              The app makes a one-off password for them and shows it to you once. They choose their own at first sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-username">User name</Label>
            <Input
              id="new-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(fields.username)}
              required
            />
            <p className="text-xs text-muted-foreground">Lower-case letters, numbers, dots, dashes and underscores.</p>
            {fields.username ? <p className="text-sm text-destructive">{fields.username}</p> : null}
          </div>
          {create.error && !fields.username ? (
            <Alert variant="destructive">
              <AlertDescription>{create.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Adding…' : 'Add learner'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
