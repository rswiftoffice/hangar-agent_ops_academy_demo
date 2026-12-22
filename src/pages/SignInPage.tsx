import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { useSignIn } from '@/api/session';
import { ApiError } from '@/lib/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SignInPage({ appName }: { appName: string }) {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // The server's message per field (a 400 from parseInput), shown under each input.
  const fields = signIn.error instanceof ApiError ? signIn.error.fields : {};

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signIn.mutate(
      { username, password },
      { onSuccess: (user) => navigate(user.mustChangePassword ? '/change-password' : '/', { replace: true }) },
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{appName}</CardTitle>
          <CardDescription>Sign in to continue.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="username">User name</Label>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                aria-invalid={Boolean(fields.username)}
                required
              />
              {fields.username ? <p className="text-sm text-destructive">{fields.username}</p> : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fields.password)}
                required
              />
              {fields.password ? <p className="text-sm text-destructive">{fields.password}</p> : null}
            </div>
            {signIn.error ? (
              <Alert variant="destructive">
                <AlertDescription>{signIn.error.message}</AlertDescription>
              </Alert>
            ) : null}
            <Button type="submit" disabled={signIn.isPending}>
              {signIn.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
