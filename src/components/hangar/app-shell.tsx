// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import * as React from 'react';
import { NavLink } from 'react-router';
import { MenuIcon, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

export interface AppShellNavItem {
  /** Route path, e.g. "/" or "/requests". */
  to: string;
  label: string;
  icon?: LucideIcon;
  /** Match the path exactly (use for "/"). */
  end?: boolean;
}

export interface AppShellProps {
  /** The app's name, shown in the top bar. */
  appName: string;
  /** Pages in the side navigation (a menu button on a phone). Empty: no navigation. */
  nav?: AppShellNavItem[];
  /** Right side of the top bar, e.g. the signed-in user's name and a sign-out button. */
  actions?: React.ReactNode;
  /** Label of the phone menu button, in the app's language. */
  menuLabel?: string;
  children: React.ReactNode;
}

function NavLinks({ nav, onNavigate }: { nav: AppShellNavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {nav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                isActive && 'bg-primary-soft text-foreground',
              )
            }
          >
            {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

/** The page frame every screen sits in: top bar, side navigation, a bounded content column. */
export function AppShell({ appName, nav = [], actions, menuLabel = 'Menu', children }: AppShellProps) {
  const [open, setOpen] = React.useState(false);
  const hasNav = nav.length > 0;
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="flex h-14 items-center gap-3 px-4">
          {hasNav ? (
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label={menuLabel}>
                  <MenuIcon />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72">
                <SheetHeader>
                  <SheetTitle>{appName}</SheetTitle>
                  <SheetDescription className="sr-only">{menuLabel}</SheetDescription>
                </SheetHeader>
                <div className="px-4">
                  <NavLinks nav={nav} onNavigate={() => setOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
          ) : null}
          <span className="truncate text-base font-semibold">{appName}</span>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </div>
      </header>
      <div className="flex flex-1">
        {hasNav ? (
          <aside className="hidden w-60 shrink-0 border-r bg-sidebar p-3 md:block">
            <NavLinks nav={nav} />
          </aside>
        ) : null}
        <main className="min-w-0 flex-1">
          <div className="mx-auto flex w-full max-w-[var(--hui-container)] flex-col gap-6 px-4 py-6 md:px-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
