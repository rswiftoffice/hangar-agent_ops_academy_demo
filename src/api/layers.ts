// The lesson details for the open layer. The lesson text is bundled with the app, not
// fetched from the server, but it is loaded on demand as its own chunk, so the drawer
// can show a loading and a failed state like any other data.
import { useQuery } from '@tanstack/react-query';

import type { LayerId } from '@/data/layers';

export const layerDetailKey = (id: LayerId | null) => ['layer-detail', id] as const;

export function useLayerDetail(id: LayerId | null) {
  return useQuery({
    queryKey: layerDetailKey(id),
    enabled: id !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const { LAYER_DETAILS } = await import('@/data/layerDetails');
      const detail = LAYER_DETAILS.find((layer) => layer.id === id);
      if (!detail) throw new Error('This lesson could not be found.');
      return detail;
    },
  });
}
