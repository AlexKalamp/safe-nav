import type { RiskLevel } from './services/avoidance/types';

export interface Palette {
  surface: string;
  raised: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  safest: string;
  fastest: string;
  lit: string;
  warning: string;
  warningSurface: string;
  /** The turn banner during navigation. */
  banner: string;
  onBanner: string;
}

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    surface: '#FFFFFF',
    raised: '#EEF3F6',
    text: '#12232E',
    muted: '#566A77',
    border: '#D5DEE4',
    primary: '#0B5C8A',
    onPrimary: '#FFFFFF',
    safest: '#0B7F6B',
    fastest: '#5B6C8F',
    lit: '#7A48B8',
    warning: '#8A4B00',
    warningSurface: '#FFF1DC',
    banner: '#0D5F5E',
    onBanner: '#FFFFFF',
  },
  dark: {
    surface: '#13202A',
    raised: '#1E2F3B',
    text: '#EDF3F6',
    muted: '#9FB2BF',
    border: '#2E424F',
    primary: '#62B6E4',
    onPrimary: '#06202F',
    safest: '#3CC7AC',
    fastest: '#9AACD0',
    lit: '#BD9BF2',
    warning: '#FFC97A',
    warningSurface: '#3A2B14',
    banner: '#11524F',
    onBanner: '#FFFFFF',
  },
};

export const RISK_COLORS: Record<RiskLevel, string> = {
  low: '#E0B02E',
  medium: '#E67A2E',
  high: '#CC3B3B',
};

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.16,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 5,
} as const;
