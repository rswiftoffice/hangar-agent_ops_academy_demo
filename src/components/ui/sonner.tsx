// Adapted from shadcn/ui (https://ui.shadcn.com, new-york style), MIT License,
// Copyright (c) 2023 shadcn. Hangar platform file: rewritten on every change,
// never edit it. Hangar tokens only, no `dark:` classes (dark comes from the theme).
// Adapted: no next-themes; the theme follows <html data-theme> or the device.
import * as React from 'react';
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

function documentTheme(): ToasterProps['theme'] {
  const theme = document.documentElement.getAttribute('data-theme');
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}

// data-theme can change after the first render (the portal's Preview frame sets
// it, see main.tsx), so the toasts watch the attribute.
function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function Toaster({ ...props }: ToasterProps) {
  const theme = React.useSyncExternalStore(subscribeToTheme, documentTheme, () => 'system' as const);
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--hui-radius)',
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
