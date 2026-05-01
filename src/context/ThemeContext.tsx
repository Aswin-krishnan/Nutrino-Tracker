import React, { createContext, useState, useEffect, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { Palette, PaletteId, palettes, DEFAULT_PALETTE_ID, colorsFor, PaletteMode } from '../theme/tokens';

export type ThemeType = 'light' | 'dark';

interface ThemeContextProps {
  theme: ThemeType;
  toggleTheme: () => void;
  paletteId: PaletteId;
  setPaletteId: (id: PaletteId) => void;
  palette: Palette;
  /** The active palette's surface tones for the current theme. */
  colors: PaletteMode;
}

export const ThemeContext = createContext<ThemeContextProps>({
  theme: 'dark',
  toggleTheme: () => {},
  paletteId: DEFAULT_PALETTE_ID,
  setPaletteId: () => {},
  palette: palettes[DEFAULT_PALETTE_ID],
  colors: palettes[DEFAULT_PALETTE_ID].dark,
});

const PALETTE_KEY = '@nutrino_palette';
const THEME_KEY = '@nutrino_theme';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeType>('dark');
  const [paletteId, setPaletteIdState] = useState<PaletteId>(DEFAULT_PALETTE_ID);

  // Restore saved theme + palette on mount
  useEffect(() => {
    (async () => {
      const [savedTheme, savedPalette] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(PALETTE_KEY),
      ]);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      } else if (systemColorScheme) {
        setTheme(systemColorScheme as ThemeType);
      }
      if (savedPalette && savedPalette in palettes) {
        setPaletteIdState(savedPalette as PaletteId);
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

  const value = useMemo<ThemeContextProps>(() => {
    const palette = palettes[paletteId];
    const colors = palette[theme];
    return { theme, toggleTheme, paletteId, setPaletteId, palette, colors };
  }, [theme, paletteId]);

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
