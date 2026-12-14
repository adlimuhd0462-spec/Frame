import type { ThemePreset, ThemePresetId } from '../types';

export const THEME_PRESETS: Record<ThemePresetId, ThemePreset> = {
  sage: {
    id: 'sage',
    label: 'Sage & Linen',
    accentHex: '#4E5D46',
    accentHoverHex: '#3E4B37',
    softBgHex: '#EFF2EC',
    softBorderHex: '#D5DDD0',
    textOnAccent: '#FAF8F5',
  },
  espresso: {
    id: 'espresso',
    label: 'Espresso & Ivory',
    accentHex: '#3D3028',
    accentHoverHex: '#2C221C',
    softBgHex: '#F3EFEA',
    softBorderHex: '#DDD4CA',
    textOnAccent: '#FAF8F5',
  },
  champagne: {
    id: 'champagne',
    label: 'Antique Champagne',
    accentHex: '#7D6036',
    accentHoverHex: '#664E2B',
    softBgHex: '#F6F1E7',
    softBorderHex: '#E4D8C4',
    textOnAccent: '#FAF8F5',
  },
  slate: {
    id: 'slate',
    label: 'French Slate',
    accentHex: '#435364',
    accentHoverHex: '#34414F',
    softBgHex: '#EEF1F4',
    softBorderHex: '#D2DAE2',
    textOnAccent: '#FAF8F5',
  },
};

export function resolveThemePreset(themeColor?: string | null): ThemePreset {
  if (themeColor && themeColor in THEME_PRESETS) {
    return THEME_PRESETS[themeColor as ThemePresetId];
  }
  return THEME_PRESETS.sage;
}
