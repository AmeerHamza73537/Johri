/**
 * Design tokens: CapCut-inspired dark UI with a single accent.
 * Use `useThemeColors()` for light/dark resolved values.
 */
export const tokens = {
  accent: '#7c3aed',
  accentMuted: '#a78bfa',
  danger: '#f43f5e',
  success: '#22c55e',
  dark: {
    bg: '#0b0b0f',
    surface: '#0f0f14',
    surface2: '#16161d',
    border: '#23232a',
    text: '#f4f4f5',
    textMuted: '#a1a1aa',
    overlay: 'rgba(0,0,0,0.55)',
  },
  light: {
    bg: '#f4f4f5',
    surface: '#ffffff',
    surface2: '#e4e4e7',
    border: '#d4d4d8',
    text: '#18181b',
    textMuted: '#52525b',
    overlay: 'rgba(255,255,255,0.6)',
  },
} as const;
