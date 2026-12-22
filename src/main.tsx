// Hangar platform file: rewritten on every change, never edit it.
// The app's pages are the route objects src/routes.tsx exports as `routes`.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { queryClient } from '@/lib/query-client';
import { routes } from './routes';
import './hangar/theme.css';

// Hangar's Preview frame tells the app the portal's light or dark choice, so a
// framed app matches the portal and not the device (a frame cannot change a
// page's prefers-color-scheme). An app that sets data-theme itself, the Look
// panel's choice, keeps it. The same two names are in the portal's embedTheme.js.
// The message is trusted only from the portal's own origin, which the app's
// server writes into index.html (HANGAR_PORTAL_ORIGIN, https only); without it
// the app listens to nothing and follows the device.
const PORTAL_THEME_MESSAGE = 'hangar:theme';
const EMBED_READY_MESSAGE = 'hangar:embed-ready';
const PORTAL_ORIGIN_META = 'meta[name="hangar-portal-origin"]';

function readPortalOrigin() {
  return document.querySelector(PORTAL_ORIGIN_META)?.getAttribute('content') || null;
}

function followPortalTheme() {
  const root = document.documentElement;
  const portalOrigin = readPortalOrigin();
  if (!portalOrigin || window.parent === window || root.hasAttribute('data-theme')) return;
  window.addEventListener('message', (event) => {
    if (event.origin !== portalOrigin || event.source !== window.parent) return;
    if (event.data?.type !== PORTAL_THEME_MESSAGE) return;
    if (event.data.mode === 'light' || event.data.mode === 'dark') root.setAttribute('data-theme', event.data.mode);
  });
  window.parent.postMessage({ type: EMBED_READY_MESSAGE }, portalOrigin);
}

followPortalTheme();

const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
