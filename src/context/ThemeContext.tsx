import React, { createContext, useState, useEffect, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { Palette, PaletteId, palettes, DEFAULT_PALETTE_ID, colorsFor, PaletteMode } from '../theme/tokens';

export type ThemeType = 'light' | 'dark';
/**
 * Dashboard hero style. The classic style (legacy) shows a horizontal kcal
 * progress bar and macro chip row. The "rings" style shows three concentric
 * Apple-Watch-style rings (kcal/protein/water) with a center percentage.
 * Both feature parity — same data, different presentation.
 */
export type DashboardStyle = 'classic' | 'rings';

interface ThemeContextProps {
  theme: ThemeType;
  toggleTheme: () => void;
  paletteId: PaletteId;
  setPaletteId: (id: PaletteId) => void;
  palette: Palette;
  /** The active palette's surface tones for the current theme. */
  colors: PaletteMode;
  dashboardStyle: DashboardStyle;
  setDashboardStyle: (s: DashboardStyle) => void;
}

export const ThemeContext = createContext<ThemeContextProps>({
  theme: 'dark',
  toggleTheme: () => {},
  paletteId: DEFAULT_PALETTE_ID,
  setPaletteId: () => {},
  palette: palettes[DEFAULT_PALETTE_ID],
  colors: palettes[DEFAULT_PALETTE_ID].dark,
  dashboardStyle: 'classic',
  setDashboardStyle: () => {},
});

const PALETTE_KEY = '@nutrino_palette';
const THEME_KEY = '@nutrino_theme';
const DASHBOARD_STYLE_KEY = '@nutrino_dashboard_style';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeType>('dark');
  const [paletteId, setPaletteIdState] = useState<PaletteId>(DEFAULT_PALETTE_ID);
  const [dashboardStyle, setDashboardStyleState] = useState<DashboardStyle>('classic');

  // Restore saved theme + palette + dashboard style on mount
  useEffect(() => {
    (async () => {
      const [savedTheme, savedPalette, savedStyle] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(PALETTE_KEY),
        AsyncStorage.getItem(DASHBOARD_STYLE_KEY),
      ]);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      } else if (systemColorScheme) {
        setTheme(systemColorScheme as ThemeType);
      }
      if (savedPalette && savedPalette in palettes) {
        setPaletteIdState(savedPalette as PaletteId);
      }
      if (savedStyle === 'classic' || savedStyle === 'rings') {
        setDashboardStyleState(savedStyle);
      }
    })();
  }, []);

  // Keep the system UI background in sync with the active palette + theme,
  // so the OS bar areas don't flash a stale color when navigating.
  useEffect(() => {
    const c = colorsFor(theme, paletteId);
    SystemUI.setBackgroundColorAsync(c.background[0]).catch(() => {});
  }, [theme, paletteId]);

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
      return next;
    });
  };

  const setPaletteId = (id: PaletteId) => {
    setPaletteIdState(id);
    AsyncStorage.setItem(PALETTE_KEY, id).catch(() => {});
  };

  const setDashboardStyle = (s: DashboardStyle) => {
    setDashboardStyleState(s);
    AsyncStorage.setItem(DASHBOARD_STYLE_KEY, s).catch(() => {});
  };

  const value = useMemo<ThemeContextProps>(() => {
    const palette = palettes[paletteId];
    const colors = palette[theme];
    return { theme, toggleTheme, paletteId, setPaletteId, palette, colors, dashboardStyle, setDashboardStyle };
  }, [theme, paletteId, dashboardStyle]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

/**
 * Convenience hook returning the active palette + resolved theme colors.
 * Prefer this over reading static `tokens.brand.*` so screens automatically
 * follow the user's selected theme.
 */
export const usePalette = () => {
  const { palette, colors, theme } = useContext(ThemeContext);
  return { palette, colors, theme };
};
