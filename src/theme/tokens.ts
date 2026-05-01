/**
 * Design tokens for Nutrino.
 *
 * The app supports 5 swappable color palettes (themes), each with its own
 * brand color, hero gradient, macro stops, and dark/light surfaces. The
 * active palette is selected by the user from Profile and persisted via
 * AsyncStorage; resolved at render via `usePalette()` from ThemeContext.
 *
 * Usage:
 *   import { tokens } from '../theme/tokens';        // static (spacing/radius/typography)
 *   import { usePalette } from '../context/ThemeContext'; // dynamic colors
 */

// ── Static (palette-independent) tokens ────────────────────────────────

export const tokens = {
  spacing: {
    xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48,
  },
  radius: {
    sm: 8, md: 12, lg: 16, xl: 24, pill: 999,
  },
  typography: {
    display: 36, h1: 24, h2: 18, body: 15, small: 13, tiny: 11,
  },
  // Legacy `brand` block — older screens still reference these. They map
  // to the Tailwind Blue palette so anything we haven't migrated to
  // usePalette() looks correct under the default theme. Migrate piece-by-
  // piece to the dynamic palette via the hook.
  brand: {
    primary: '#3b82f6',
    primaryDark: '#2563eb',
    primaryLight: '#bfdbfe',
    success: '#0d9488',
    successLight: '#5eead4',
    danger: '#dc2626',
    warning: '#f59e0b',
    streak: '#f97316',
  },
} as const;

// ── Theme-dependent surfaces ───────────────────────────────────────────

export interface PaletteMode {
  background: readonly [string, string, ...string[]]; // gradient stops
  surface: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  shimmer: string;
}

// ── Palette definition ─────────────────────────────────────────────────

export type PaletteId =
  | 'tailwindBlue'
  | 'mangoSunset'
  | 'onyx'
  | 'forestRun'
  | 'indigoPulse';

export interface Palette {
  id: PaletteId;
  name: string;
  description: string;
  /** Tiny preview swatch shown in the theme picker. */
  swatch: readonly [string, string, string];
  // Brand colors (constant across light/dark)
  primary: string;
  primaryDark: string;
  primaryLight: string;
  /** Used for streak flame, achievements, success accents. */
  streak: string;
  /** Hero card gradient (default state). */
  heroGradient: readonly [string, string, ...string[]];
  /** Hero card gradient when goal hit. */
  heroGradientGoalHit: readonly [string, string, ...string[]];
  /** 3-stop gradients for protein / carbs / fat progress bars. */
  macroProtein: readonly [string, string];
  macroCarbs: readonly [string, string];
  macroFats: readonly [string, string];
  /** Theme-specific surface palettes. */
  light: PaletteMode;
  dark: PaletteMode;
}

// ── Shared light/dark mode skeletons (per palette overrides per palette) ──

const lightBase: PaletteMode = {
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

// ── Palettes ───────────────────────────────────────────────────────────

export const palettes: Record<PaletteId, Palette> = {
  tailwindBlue: {
    id: 'tailwindBlue',
    name: 'Default Blue',
    description: 'The classic. Cool, clean, technical.',
    swatch: ['#3b82f6', '#1e3a8a', '#bfdbfe'],
    primary: '#3b82f6',
    primaryDark: '#2563eb',
    primaryLight: '#bfdbfe',
    streak: '#f97316',
    heroGradient: ['#1e3a8a', '#2563eb', '#3b82f6'],
    heroGradientGoalHit: ['#0d9488', '#14b8a6', '#2dd4bf'],
    macroProtein: ['#f87171', '#dc2626'],
    macroCarbs: ['#2dd4bf', '#0d9488'],
    macroFats: ['#facc15', '#ca8a04'],
    light: { ...lightBase },
    dark: {
      background: ['#020617', '#0b1120', '#162033'],
      surface: 'rgba(20, 28, 45, 0.85)',
      surfaceMuted: 'rgba(10, 16, 28, 0.92)',
      textPrimary: '#f8fafc',
      textSecondary: '#9ca8bb',
      textMuted: '#64748b',
      border: 'rgba(255, 255, 255, 0.10)',
      borderStrong: 'rgba(255, 255, 255, 0.20)',
      shimmer: 'rgba(255, 255, 255, 0.08)',
    },
  },

  mangoSunset: {
    id: 'mangoSunset',
    name: 'Mango Sunset',
    description: 'Warm saffron and turmeric. Distinctive and Indian-inspired.',
    swatch: ['#f97316', '#fbbf24', '#fb7185'],
    primary: '#f97316',
    primaryDark: '#ea580c',
    primaryLight: '#fed7aa',
    streak: '#fbbf24',
    heroGradient: ['#7c2d12', '#c2410c', '#f97316'],
    heroGradientGoalHit: ['#65a30d', '#84cc16', '#a3e635'],
    macroProtein: ['#fb7185', '#e11d48'],
    macroCarbs: ['#fbbf24', '#d97706'],
    macroFats: ['#a3e635', '#65a30d'],
    light: {
      ...lightBase,
      background: ['#fffbeb', '#fff7ed', '#fef3c7'],
      surfaceMuted: '#fff7ed',
    },
    dark: {
      background: ['#1c1430', '#221a3d', '#0f0a1f'],
      surface: 'rgba(36, 25, 50, 0.85)',
      surfaceMuted: 'rgba(20, 13, 30, 0.92)',
      textPrimary: '#fef3c7',
      textSecondary: '#d6c9b8',
      textMuted: '#8b7d6e',
      border: 'rgba(251, 191, 36, 0.10)',
      borderStrong: 'rgba(251, 191, 36, 0.22)',
      shimmer: 'rgba(251, 191, 36, 0.06)',
    },
  },

  onyx: {
    id: 'onyx',
    name: 'Onyx',
    description: 'Pure black and emerald. Premium, restrained, serious.',
    swatch: ['#10b981', '#000000', '#f59e0b'],
    primary: '#10b981',
    primaryDark: '#059669',
    primaryLight: '#a7f3d0',
    streak: '#f59e0b',
    heroGradient: ['#022c22', '#064e3b', '#065f46'],
    heroGradientGoalHit: ['#10b981', '#34d399', '#6ee7b7'],
    macroProtein: ['#f87171', '#ef4444'],
    macroCarbs: ['#38bdf8', '#0284c7'],
    macroFats: ['#fbbf24', '#d97706'],
    light: { ...lightBase },
    dark: {
      background: ['#000000', '#050507', '#0a0a0c'],
      surface: 'rgba(20, 20, 22, 0.92)',
      surfaceMuted: 'rgba(12, 12, 14, 0.95)',
      textPrimary: '#fafafa',
      textSecondary: '#a1a1aa',
      textMuted: '#52525b',
      border: 'rgba(255, 255, 255, 0.08)',
      borderStrong: 'rgba(255, 255, 255, 0.16)',
      shimmer: 'rgba(255, 255, 255, 0.06)',
    },
  },

  forestRun: {
    id: 'forestRun',
    name: 'Forest Run',
    description: 'Deep emerald and lime. Wellness, nature, alive.',
    swatch: ['#059669', '#84cc16', '#ea580c'],
    primary: '#059669',
    primaryDark: '#047857',
    primaryLight: '#a7f3d0',
    streak: '#ea580c',
    heroGradient: ['#022c22', '#064e3b', '#047857'],
    heroGradientGoalHit: ['#84cc16', '#a3e635', '#bef264'],
    macroProtein: ['#fb7185', '#e11d48'],
    macroCarbs: ['#a3a330', '#65a30d'],
    macroFats: ['#fbbf24', '#d97706'],
    light: {
      ...lightBase,
      background: ['#f0fdf4', '#ecfdf5', '#d1fae5'],
    },
    dark: {
      background: ['#0a1f1a', '#0d2823', '#112d24'],
      surface: 'rgba(15, 35, 28, 0.85)',
      surfaceMuted: 'rgba(8, 22, 18, 0.92)',
      textPrimary: '#ecfdf5',
      textSecondary: '#a7d4c0',
      textMuted: '#6b8a7d',
      border: 'rgba(132, 204, 22, 0.10)',
      borderStrong: 'rgba(132, 204, 22, 0.22)',
      shimmer: 'rgba(132, 204, 22, 0.06)',
    },
  },

  indigoPulse: {
    id: 'indigoPulse',
    name: 'Indigo Pulse',
    description: 'Refined indigo and hot pink. Cosmic, modern, electric.',
    swatch: ['#6366f1', '#ec4899', '#a78bfa'],
    primary: '#6366f1',
    primaryDark: '#4f46e5',
    primaryLight: '#c7d2fe',
    streak: '#ec4899',
    heroGradient: ['#1e1b4b', '#312e81', '#4338ca'],
    heroGradientGoalHit: ['#ec4899', '#f472b6', '#fbbf24'],
    macroProtein: ['#fb7185', '#e11d48'],
    macroCarbs: ['#5eead4', '#0d9488'],
    macroFats: ['#facc15', '#ca8a04'],
    light: { ...lightBase },
    dark: {
      background: ['#0c0a26', '#1a1450', '#1e1b4b'],
      surface: 'rgba(28, 26, 60, 0.85)',
      surfaceMuted: 'rgba(15, 13, 38, 0.92)',
      textPrimary: '#f5f3ff',
      textSecondary: '#a5a1c4',
      textMuted: '#6b6890',
      border: 'rgba(199, 210, 254, 0.10)',
      borderStrong: 'rgba(199, 210, 254, 0.22)',
      shimmer: 'rgba(199, 210, 254, 0.06)',
    },
  },
};

export const PALETTE_LIST: PaletteId[] = ['tailwindBlue', 'mangoSunset', 'onyx', 'forestRun', 'indigoPulse'];

export const DEFAULT_PALETTE_ID: PaletteId = 'tailwindBlue';

// ── Convenience helper for screens not on the new hook yet ─────────────

export const colorsFor = (theme: 'light' | 'dark', paletteId: PaletteId = DEFAULT_PALETTE_ID): PaletteMode => {
  return palettes[paletteId][theme];
};

// Legacy export — still used by the onboarding screen.
export const lightTheme = palettes.tailwindBlue.light;
export const darkTheme = palettes.tailwindBlue.dark;
