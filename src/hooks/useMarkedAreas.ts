import { useCallback, useMemo } from 'react';
import { addArea, AREAS_KEY, areaToZone, parseAreas, removeArea } from '../state/areasModel';
import type { LngLat } from '../types';
import { useStored } from './useStored';

/** Areas the user marked to avoid. The list is kept on this device. */
export function useMarkedAreas() {
  const [areas, change] = useStored(AREAS_KEY, parseAreas);
  return {
    markedZones: useMemo(() => areas.map(areaToZone), [areas]),
    markArea: useCallback(
      (center: LngLat, radiusM: number) => change((l) => addArea(l, { id: `marked-${Date.now()}`, center, radiusM })),
      [change],
    ),
    unmarkArea: useCallback((id: string) => change((l) => removeArea(l, id)), [change]),
  };
}
