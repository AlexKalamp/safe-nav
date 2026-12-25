import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

/** State kept on this device. `parse` must accept anything, including null. */
export function useStored<T>(key: string, parse: (raw: unknown) => T): [T, (update: (value: T) => T) => void] {
  const [value, setValue] = useState<T>(() => parse(null));
  const latest = useRef(value);
  const loaded = useRef<Promise<void> | null>(null);

  useEffect(() => {
    loaded.current = AsyncStorage.getItem(key)
      .then((text) => {
        latest.current = parse(text ? JSON.parse(text) : null);
        setValue(latest.current);
      })
      .catch((error: unknown) => console.warn(`Could not load ${key}`, error));
  }, [key, parse]);

  const change = useCallback(
    async (update: (value: T) => T) => {
      // Wait for storage, so an early change cannot overwrite what was saved.
      await loaded.current;
      latest.current = update(latest.current);
      setValue(latest.current);
      await AsyncStorage.setItem(key, JSON.stringify(latest.current)).catch((error: unknown) =>
        console.warn(`Could not save ${key}`, error),
      );
    },
    [key],
  );

  return [value, useCallback((update) => void change(update), [change])];
}
