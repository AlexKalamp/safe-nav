import type { Language, ThemePreference, TravelMode, Units } from '../types';

/** `auto` avoids poorly lit streets from sunset to sunrise. */
export type LightingMode = 'off' | 'auto' | 'on';

export interface Settings {
  mode: TravelMode;
  crimeThreshold: number;
  lighting: LightingMode;
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  units: Units;
  language: Language;
  theme: ThemePreference;
  voice: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'walking',
  crimeThreshold: 60,
  lighting: 'auto',
  avoidTolls: false,
  avoidHighways: false,
  avoidFerries: false,
  units: 'metric',
  language: 'en',
  theme: 'system',
  voice: true,
};

export const STORAGE_KEY = 'safenav.settings.v1';

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.find((item) => item === value) ?? fallback;

/** Rebuilds settings field by field, so stale or damaged storage cannot produce bad values. */
export function parseSettings(raw: unknown): Settings {
  const s: Record<string, unknown> = typeof raw === 'object' && raw !== null ? { ...raw } : {};
  const d = DEFAULT_SETTINGS;
  const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
  return {
    mode: oneOf(s.mode, ['walking', 'driving'], d.mode),
    crimeThreshold:
      typeof s.crimeThreshold === 'number' && s.crimeThreshold >= 0 && s.crimeThreshold <= 100
        ? s.crimeThreshold
        : d.crimeThreshold,
    // Earlier versions stored an on/off switch. Keep an explicit "on".
    lighting: oneOf(s.lighting, ['off', 'auto', 'on'], s.avoidPoorLighting === true ? 'on' : d.lighting),
    avoidTolls: bool(s.avoidTolls, d.avoidTolls),
    avoidHighways: bool(s.avoidHighways, d.avoidHighways),
    avoidFerries: bool(s.avoidFerries, d.avoidFerries),
    units: oneOf(s.units, ['metric', 'imperial'], d.units),
    language: oneOf(s.language, ['en', 'el'], d.language),
    theme: oneOf(s.theme, ['light', 'dark', 'system'], d.theme),
    voice: bool(s.voice, d.voice),
  };
}
