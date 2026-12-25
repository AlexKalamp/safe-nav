import { useCallback } from 'react';
import type { Place } from '../services/routing';
import { addRecent, parsePlaces, PLACES_KEY, toggleSaved } from '../state/placesModel';
import { useStored } from './useStored';

/** Saved and recent places. They stay on this device. */
export function usePlaces() {
  const [places, change] = useStored(PLACES_KEY, parsePlaces);
  return {
    places,
    toggleSaved: useCallback((place: Place) => change((l) => toggleSaved(l, place)), [change]),
    addRecent: useCallback((place: Place) => change((l) => addRecent(l, place)), [change]),
    clearRecent: useCallback(() => change((l) => ({ ...l, recent: [] })), [change]),
  };
}
