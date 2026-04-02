import { useColorScheme } from 'react-native';

import { tokens } from '@/theme/tokens';
import { useThemeStore } from '@/store/useThemeStore';

export type ThemeColors = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  textMuted: string;
  overlay: string;
  accent: string;
  accentMuted: string;
  danger: string;
  success: string;
  isDark: boolean;
};

/** Resolves palette from theme preference + system color scheme. */
export function useThemeColors(): ThemeColors {
  const system = useColorScheme();
  const preference = useThemeStore((s) => s.preference);
  const isDark =
    preference === 'system' ? system !== 'light' : preference === 'dark';

  const palette = isDark ? tokens.dark : tokens.light;

  return {
    ...palette,
    accent: tokens.accent,
    accentMuted: tokens.accentMuted,
    danger: tokens.danger,
    success: tokens.success,
    isDark,
  };
}
