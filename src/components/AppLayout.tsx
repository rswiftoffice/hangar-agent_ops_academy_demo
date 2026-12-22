// The signed-in frame: checks the session (navigation only, the server protects the
// data), shows the four lessons in the side navigation and shares the sandbox choices.
import { MotionConfig } from 'framer-motion';
import { FlaskConicalIcon, LogOutIcon, MapIcon, PackageIcon, RocketIcon, UsersIcon } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router';

import { useSession, useSignOut } from '@/api/session';
import { ErrorState, Loading } from '@/components/hangar/data-states';
import { AppShell, type AppShellNavItem } from '@/components/hangar/app-shell';
import { Button } from '@/components/ui/button';
import { SandboxProvider } from '@/lib/sandboxStore';

export const APP_NAME = 'AgentOps Academy';
const CHANGE_PASSWORD_PATH = '/change-password';

const LESSON_NAV: AppShellNavItem[] = [
  { to: '/', label: 'Architecture Map', icon: MapIcon, end: true },
  { to: '/sandbox', label: 'Deployment Sandbox', icon: RocketIcon },
  { to: '/chaos', label: 'Chaos Lab', icon: FlaskConicalIcon },
  { to: '/export', label: 'Export Center', icon: PackageIcon },
];
const PEOPLE_NAV: AppShellNavItem = { to: '/people', label: 'People', icon: UsersIcon };

export default function AppLayout() {
  const { data: user, error, isPending, refetch } = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Loading label="Checking your session" rows={4} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.mustChangePassword && location.pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />;
  }

  const nav = user.mustChangePassword ? [] : user.role === 'admin' ? [...LESSON_NAV, PEOPLE_NAV] : LESSON_NAV;

  return (
    <MotionConfig reducedMotion="user">
      <SandboxProvider>
        <AppShell
          appName={APP_NAME}
          nav={nav}
          menuLabel="Menu"
          actions={
            <>
              <span className="hidden max-w-32 truncate text-sm text-muted-foreground sm:inline" title={user.username}>
                {user.username}
              </span>
              {user.mustChangePassword ? null : (
                <Button asChild variant="ghost" size="sm">
                  <Link to={CHANGE_PASSWORD_PATH}>Password</Link>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate('/sign-in', { replace: true }) })}
              >
                <LogOutIcon /> Sign out
              </Button>
            </>
          }
        >
          <Outlet />
        </AppShell>
      </SandboxProvider>
    </MotionConfig>
  );
}
