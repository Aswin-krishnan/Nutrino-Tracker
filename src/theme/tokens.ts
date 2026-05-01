/**
 * Design tokens for Nutrino.
 *
 * Single source of truth for colors, spacing, radius, and typography.
 * Anywhere you'd reach for a hex value or a `paddingHorizontal: 16`,
 * import from here instead so the app stays visually coherent.
 *
 * Usage:
 *   import { tokens, useThemeColors } from '../theme/tokens';
 *   const c = useThemeColors();
 *   <View style={{ padding: tokens.spacing.md, backgroundColor: c.surface }} />
 */

export const tokens = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 999,
  },
  typography: {
    // Use these as size-only tokens; pair with fontWeight inline.
    display: 36,
    h1: 24,
    h2: 18,
    body: 15,
    small: 13,
    tiny: 11,
  },
  // Brand and semantic colors that don't change with theme.
  brand: {
    primary: '#3b82f6',       // Blue 500 — main CTA, links, active states
    primaryDark: '#2563eb',   // Blue 600 — gradient end / pressed
    primaryLight: '#bfdbfe',  // Blue 200 — soft accent
    success: '#0d9488',       // Teal 600 — water goal met, success toasts
    successLight: '#5eead4',  // Teal 300
    danger: '#dc2626',        // Red 600 — destructive actions, sync errors
    warning: '#f59e0b',       // Amber 500
    streak: '#f97316',        // Orange 500 — streak flame
  },
} as const;

// ── Theme-dependent colors ────────────────────────────────────────────

export interface ThemeColors {
  background: readonly [string, string, ...string[]]; // gradient stops
  surface: string;          // card background
  surfaceMuted: string;     // input bg, secondary surface
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  shimmer: string;          // skeleton loader tone
}

export const lightTheme: ThemeColors = {
  background: ['#f8fafc', '#f1f5f9', '#e2e8f0'],
  surface: '#ffffff',
  surfaceMuted: '#f8fafc',
  textPrimary: '#0f172a',
  textSecondary: '#64748b',
  textMuted: '#94a3b8',
  border: '#cbd5e1',
  borderStrong: '#94a3b8',
  shimmer: '#e2e8f0',
};

export const darkTheme: ThemeColors = {
  background: ['#020617', '#0b1120', '#162033'],
  surface: 'rgba(20, 28, 45, 0.85)',     // a touch more opaque so cards hold their own on AMOLED
  surfaceMuted: 'rgba(10, 16, 28, 0.92)',
  textPrimary: '#f8fafc',
  textSecondary: '#9ca8bb',
  textMuted: '#64748b',
  border: 'rgba(255, 255, 255, 0.10)',    // slightly stronger separation
  borderStrong: 'rgba(255, 255, 255, 0.20)',
  shimmer: 'rgba(255, 255, 255, 0.08)',
};

export const colorsFor = (theme: 'light' | 'dark'): ThemeColors =>
  theme === 'dark' ? darkTheme : lightTheme;
