// Reset Estética - Design Tokens
// Matches the web app (figma-app-correto) pixel-perfect

export const COLORS = {
  // Core
  background: '#040404',
  surface: '#0c0c0c',
  yellow: '#fff000',
  white: '#f4f4f5',

  // Text
  textPrimary: '#f4f4f5',
  textSecondary: '#a1a1aa',
  textMuted: '#52525b',
  textDark: '#3f3f46',

  // Borders
  border: 'rgba(255,255,255,0.06)',
  borderLight: 'rgba(255,255,255,0.08)',
  borderYellow: 'rgba(255,240,0,0.4)',

  // Service colors
  blue: '#3b82f6',
  green: '#10b981',
  purple: '#8b5cf6',
  red: '#ff4444',
  teal: '#32bcad',

  // Transparent
  yellowGlow: 'rgba(255, 240, 0, 0.6)',
  yellowSubtle: 'rgba(255, 240, 0, 0.08)',
  yellowFaint: 'rgba(255, 240, 0, 0.02)',
} as const;

export const SHADOWS = {
  yellowGlow: {
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
  },
  yellowSmall: {
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 4,
  },
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  '2xl': 18,
  '3xl': 20,
  '4xl': 22,
  '5xl': 24,
  full: 9999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;

export const FONTS = {
  regular: { fontWeight: '400' as const },
  medium: { fontWeight: '500' as const },
  semibold: { fontWeight: '600' as const },
  bold: { fontWeight: '700' as const },
  extrabold: { fontWeight: '800' as const },
  black: { fontWeight: '900' as const },
} as const;
