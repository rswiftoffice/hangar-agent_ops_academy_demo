import { useRef, useState } from 'react';
import { MapIcon, MousePointerClickIcon } from 'lucide-react';

import { LayerDiagram } from '@/components/LayerDiagram';
import { LayerDrawer } from '@/components/LayerDrawer';
import { PageHeader } from '@/components/hangar/page-header';
import { Card, CardContent } from '@/components/ui/card';
import type { LayerId } from '@/data/layers';

export default function ArchitectureMapPage() {
  const [selected, setSelected] = useState<LayerId | null>(null);
  const [lastOpened, setLastOpened] = useState<LayerId | null>(null);
  const buttonRefs = useRef<Partial<Record<LayerId, HTMLButtonElement | null>>>({});

  function open(id: LayerId) {
    setSelected(id);
    setLastOpened(id);
  }

  return (
    <>
      <PageHeader
        title="Architecture Map"
        description="A production agent is five separate layers. Open one to see what breaks and how providers compare."
        icon={MapIcon}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <LayerDiagram selected={selected} onSelect={open} buttonRefs={buttonRefs} />
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardContent className="flex items-start gap-3 text-sm">
              <MousePointerClickIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <span className="font-medium">Pick a layer to see what breaks and how to fix it.</span>
                <span className="mt-1 block text-muted-foreground">
                  Requests flow from top to bottom. The Agent Runtime is a good place to start.
                </span>
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
      <LayerDrawer
        layerId={selected}
        onClose={() => setSelected(null)}
        onClosed={() => (lastOpened ? buttonRefs.current[lastOpened]?.focus() : undefined)}
      />
    </>
  );
}
