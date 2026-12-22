import { motion } from 'framer-motion';
import { ArrowDownIcon } from 'lucide-react';
import type { MutableRefObject } from 'react';

import { LAYERS, type LayerId } from '@/data/layers';
import { cn } from '@/lib/utils';

interface Props {
  selected: LayerId | null;
  onSelect: (id: LayerId) => void;
  /** Lets the page return keyboard focus to the layer that opened the drawer. */
  buttonRefs: MutableRefObject<Partial<Record<LayerId, HTMLButtonElement | null>>>;
}

function FlowArrow() {
  return (
    <div className="relative flex h-8 items-center justify-center text-muted-foreground" aria-hidden="true">
      <ArrowDownIcon className="size-4" />
      <motion.span
        className="absolute top-0 size-1.5 rounded-full bg-primary"
        animate={{ y: [0, 26], opacity: [1, 0] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeIn' }}
      />
    </div>
  );
}

/** The five layers in the order a request travels, as keyboard-reachable buttons. */
export function LayerDiagram({ selected, onSelect, buttonRefs }: Props) {
  return (
    <ol className="flex flex-col" aria-label="Request flow through the five layers">
      {LAYERS.map((layer, index) => {
        const Icon = layer.icon;
        const active = selected === layer.id;
        const suggested = selected === null && layer.id === 'runtime';
        return (
          <li key={layer.id} className="flex flex-col">
            {index > 0 ? <FlowArrow /> : null}
            <button
              type="button"
              ref={(node) => {
                buttonRefs.current[layer.id] = node;
              }}
              onClick={() => onSelect(layer.id)}
              aria-haspopup="dialog"
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                active && 'border-primary bg-primary-soft',
                suggested && 'border-primary/50 ring-1 ring-primary/30',
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="font-semibold">
                    <span className="mr-2 font-mono text-xs text-muted-foreground">{index + 1}</span>
                    {layer.name}
                  </span>
                  {suggested ? <span className="text-xs font-medium text-primary">Start here</span> : null}
                </span>
                <span className="block font-mono text-xs text-muted-foreground">{layer.tech}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{layer.summary}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
