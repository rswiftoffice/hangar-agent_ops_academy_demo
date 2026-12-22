// The app's pages. Hangar's src/main.tsx builds the router from `routes`. Every
// page except the sign-in page sits inside the AppLayout (session check, side
// navigation, shared sandbox choices).
import { type RouteObject } from 'react-router';

import AppLayout, { APP_NAME } from '@/components/AppLayout';
import { RouteError } from '@/components/hangar/route-error';
import ArchitectureMapPage from '@/pages/ArchitectureMapPage';
import ChangePasswordPage from '@/pages/ChangePasswordPage';
import ChaosLabPage from '@/pages/ChaosLabPage';
import DeploymentSandboxPage from '@/pages/DeploymentSandboxPage';
import ExportCenterPage from '@/pages/ExportCenterPage';
import NotFoundPage from '@/pages/NotFoundPage';
import PeoplePage from '@/pages/PeoplePage';
import SignInPage from '@/pages/SignInPage';

export const routes: RouteObject[] = [
  { path: '/sign-in', element: <SignInPage appName={APP_NAME} />, errorElement: <RouteError /> },
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <ArchitectureMapPage /> },
      { path: 'sandbox', element: <DeploymentSandboxPage /> },
      { path: 'chaos', element: <ChaosLabPage /> },
      { path: 'export', element: <ExportCenterPage /> },
      { path: 'people', element: <PeoplePage /> },
      { path: 'change-password', element: <ChangePasswordPage /> },
      // Last: an address no route matches shows "Page not found".
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
