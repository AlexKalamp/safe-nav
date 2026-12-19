import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Place } from '../services/routing';
import { addRecent, parsePlaces, PLACES_KEY, toggleSaved, type PlaceLists } from '../state/placesModel';

/** Saved and recent places. They stay on this device. */
export function usePlaces() {
  const [places, setPlaces] = useState<PlaceLists>({ saved: [], recent: [] });
  const latest = useRef(places);
  const loaded = useRef<Promise<void> | null>(null);

  useEffect(() => {
    loaded.current = AsyncStorage.getItem(PLACES_KEY)
      .then((text) => {
        latest.current = parsePlaces(text ? JSON.parse(text) : null);
        setPlaces(latest.current);
      })
      .catch((error: unknown) => console.warn('Could not load places', error));
  }, []);

  const change = useCallback(async (update: (lists: PlaceLists) => PlaceLists) => {
    // Wait for storage, so an early change cannot overwrite the saved list.
    await loaded.current;
    latest.current = update(latest.current);
    setPlaces(latest.current);
    await AsyncStorage.setItem(PLACES_KEY, JSON.stringify(latest.current)).catch((error: unknown) =>
      console.warn('Could not save places', error),
    );
  }, []);

  return {
    places,
    toggleSaved: useCallback((place: Place) => void change((l) => toggleSaved(l, place)), [change]),
    addRecent: useCallback((place: Place) => void change((l) => addRecent(l, place)), [change]),
    clearRecent: useCallback(() => void change((l) => ({ ...l, recent: [] })), [change]),
  };
}
