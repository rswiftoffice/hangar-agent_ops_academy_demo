import { LightbulbIcon, TriangleAlertIcon } from 'lucide-react';

import { useLayerDetail } from '@/api/layers';
import { ErrorState } from '@/components/hangar/data-states';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PROVIDERS } from '@/data/layerDetails';
import { findLayer, type LayerId } from '@/data/layers';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface Props {
  layerId: LayerId | null;
  onClose: () => void;
  /** Called after the drawer closes so the page can focus the layer that opened it. */
  onClosed: () => void;
}

function DrawerSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3 px-4 pb-4">
      <span className="sr-only">Loading the lesson</span>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

function DrawerBody({ layerId }: { layerId: LayerId }) {
  const { data, error, isPending, refetch } = useLayerDetail(layerId);
  if (error) {
    return (
      <div className="px-4 pb-4">
        <ErrorState error={error} title="The lesson could not load" onRetry={() => void refetch()} />
      </div>
    );
  }
  if (isPending) return <DrawerSkeleton />;
  return (
    <div className="flex flex-col gap-5 px-4 pb-6">
      <p className="flex gap-2 text-sm">
        <LightbulbIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <span className="font-medium">Portable by design: </span>
          {data.portable}
        </span>
      </p>
      <section aria-labelledby="pitfalls-heading" className="flex flex-col gap-3">
        <h3 id="pitfalls-heading" className="text-sm font-semibold">
          What goes wrong in production
        </h3>
        {data.pitfalls.map((pitfall) => (
          <Card key={pitfall.title} className="gap-2 py-4">
            <CardHeader className="px-4">
              <CardTitle className="flex items-center gap-2 text-sm">
                <TriangleAlertIcon className="size-4 shrink-0 text-warning" aria-hidden="true" />
                {pitfall.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 px-4 text-sm">
              <p className="text-muted-foreground">{pitfall.problem}</p>
              <p>
                <span className="font-medium">Fix: </span>
                {pitfall.fix}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>
      <section aria-labelledby="providers-heading" className="flex flex-col gap-2">
        <h3 id="providers-heading" className="text-sm font-semibold">
          AWS vs Google Cloud vs Azure vs Self-hosted
        </h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Provider</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {PROVIDERS.map((provider) => (
              <TableRow key={provider.id}>
                <TableCell className="font-medium">{provider.label}</TableCell>
                <TableCell className="whitespace-nowrap">{data.providers[provider.id].service}</TableCell>
                <TableCell className="min-w-56 whitespace-normal text-muted-foreground">
                  {data.providers[provider.id].note}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">
          Providers rename their services often. Check their own documentation before you rely on a name.
        </p>
      </section>
    </div>
  );
}

export function LayerDrawer({ layerId, onClose, onClosed }: Props) {
  const wide = useMediaQuery('(min-width: 768px)');
  const layer = findLayer(layerId);
  return (
    <Sheet open={layerId !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side={wide ? 'right' : 'bottom'}
        className={wide ? 'w-full overflow-y-auto sm:max-w-xl' : 'h-dvh max-h-dvh overflow-y-auto'}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        <SheetHeader>
          <SheetTitle>{layer?.name ?? 'Layer'}</SheetTitle>
          <SheetDescription>{layer?.tech}</SheetDescription>
        </SheetHeader>
        {layerId ? <DrawerBody layerId={layerId} /> : null}
      </SheetContent>
    </Sheet>
  );
}
