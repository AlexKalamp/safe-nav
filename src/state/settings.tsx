import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { createTranslate, type Translate } from '../i18n';
import { palettes, type Palette } from '../theme';
import { DEFAULT_SETTINGS, parseSettings, STORAGE_KEY, type Settings } from './settingsModel';

export type { Settings } from './settingsModel';

interface SettingsContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  t: Translate;
  colors: Palette;
  isDark: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const systemScheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((text) => setSettings(parseSettings(text ? JSON.parse(text) : null)))
      .catch(() => setSettings(DEFAULT_SETTINGS));
  }, []);

  useEffect(() => {
    if (!settings) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch((error: unknown) =>
      console.warn('Could not save settings', error),
    );
  }, [settings]);

  const update = useCallback(
    (patch: Partial<Settings>) => setSettings((current) => current && { ...current, ...patch }),
    [],
  );

  const value = useMemo(() => {
    if (!settings) return null;
    const isDark = settings.theme === 'system' ? systemScheme === 'dark' : settings.theme === 'dark';
    return {
      settings,
      update,
      t: createTranslate(settings.language),
      colors: palettes[isDark ? 'dark' : 'light'],
      isDark,
    };
  }, [settings, systemScheme, update]);

  // Wait for storage so the map does not flash the wrong theme.
  if (!value) return null;
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside SettingsProvider');
  return value;
}
