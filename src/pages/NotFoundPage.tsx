import { TriangleAlertIcon } from 'lucide-react';

import { EmptyState } from '@/components/hangar/empty-state';
import { PageHeader } from '@/components/hangar/page-header';

// Hangar's server answers every page address with the app (a deep link has to
// load), so an unknown address is shown by this route, not by an error status.
export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" icon={TriangleAlertIcon} />
      <EmptyState title="There is nothing at this address" description="Use the menu to go back to a page that exists." />
    </>
  );
}
