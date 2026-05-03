import React, { createContext, useState, useEffect, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { Palette, PaletteId, palettes, DEFAULT_PALETTE_ID, colorsFor, PaletteMode } from '../theme/tokens';

export type ThemeType = 'light' | 'dark';
/**
 * Dashboard hero style — four flavours, all reading the same data:
 *  - classic: legacy gradient hero with a kcal bar and macro chip row.
 *  - rings:   3 concentric Apple-Watch rings with a centre kcal value.
 *  - minimal: ultra-clean Apple-Fitness style — huge number, hairline bar.
 *  - bento:   Bento-grid: gradient kcal tile + 3-up macro tiles.
 */
export type DashboardStyle = 'classic' | 'rings' | 'minimal' | 'bento';
/** Personality of the dashboard greeting. */
export type GreetingStyle = 'classic' | 'formal' | 'casual' | 'hype';
/** Card padding density. Compact = tighter spacing for power users. */
export type Density = 'comfy' | 'compact';
/** First day of the week for the 7-day chart. */
export type WeekStart = 'sun' | 'mon';
/** Number formatting style: 1,847 vs 1.8k */
export type NumberFormat = 'full' | 'compact';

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
  greetingStyle: GreetingStyle;
  setGreetingStyle: (s: GreetingStyle) => void;
  density: Density;
  setDensity: (d: Density) => void;
  weekStart: WeekStart;
  setWeekStart: (w: WeekStart) => void;
  numberFormat: NumberFormat;
  setNumberFormat: (f: NumberFormat) => void;
  showDailyQuote: boolean;
  setShowDailyQuote: (v: boolean) => void;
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
  greetingStyle: 'classic',
  setGreetingStyle: () => {},
  density: 'comfy',
  setDensity: () => {},
  weekStart: 'sun',
  setWeekStart: () => {},
  numberFormat: 'full',
  setNumberFormat: () => {},
  showDailyQuote: false,
  setShowDailyQuote: () => {},
});

const PALETTE_KEY = '@nutrino_palette';
const THEME_KEY = '@nutrino_theme';
const DASHBOARD_STYLE_KEY = '@nutrino_dashboard_style';
const GREETING_KEY = '@nutrino_greeting_style';
const DENSITY_KEY = '@nutrino_density';
const WEEK_START_KEY = '@nutrino_week_start';
const NUMBER_FORMAT_KEY = '@nutrino_number_format';
const DAILY_QUOTE_KEY = '@nutrino_daily_quote';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeType>('dark');
  const [paletteId, setPaletteIdState] = useState<PaletteId>(DEFAULT_PALETTE_ID);
  const [dashboardStyle, setDashboardStyleState] = useState<DashboardStyle>('classic');
  const [greetingStyle, setGreetingStyleState] = useState<GreetingStyle>('classic');
  const [density, setDensityState] = useState<Density>('comfy');
  const [weekStart, setWeekStartState] = useState<WeekStart>('sun');
  const [numberFormat, setNumberFormatState] = useState<NumberFormat>('full');
  const [showDailyQuote, setShowDailyQuoteState] = useState<boolean>(false);

  // Restore saved preferences on mount
  useEffect(() => {
    (async () => {
      const [savedTheme, savedPalette, savedStyle, savedGreeting, savedDensity, savedWeek, savedNum, savedQuote] =
        await Promise.all([
          AsyncStorage.getItem(THEME_KEY),
          AsyncStorage.getItem(PALETTE_KEY),
          AsyncStorage.getItem(DASHBOARD_STYLE_KEY),
          AsyncStorage.getItem(GREETING_KEY),
          AsyncStorage.getItem(DENSITY_KEY),
          AsyncStorage.getItem(WEEK_START_KEY),
          AsyncStorage.getItem(NUMBER_FORMAT_KEY),
          AsyncStorage.getItem(DAILY_QUOTE_KEY),
        ]);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      } else if (systemColorScheme) {
        setTheme(systemColorScheme as ThemeType);
      }
      if (savedPalette && savedPalette in palettes) {
        setPaletteIdState(savedPalette as PaletteId);
      }
      if (savedStyle === 'classic' || savedStyle === 'rings' || savedStyle === 'minimal' || savedStyle === 'bento') {
        setDashboardStyleState(savedStyle);
      }
      if (['classic', 'formal', 'casual', 'hype'].includes(savedGreeting || '')) {
        setGreetingStyleState(savedGreeting as GreetingStyle);
      }
      if (savedDensity === 'compact' || savedDensity === 'comfy') {
        setDensityState(savedDensity);
      }
      if (savedWeek === 'sun' || savedWeek === 'mon') {
        setWeekStartState(savedWeek);
      }
      if (savedNum === 'full' || savedNum === 'compact') {
        setNumberFormatState(savedNum);
      }
      if (savedQuote === 'true' || savedQuote === 'false') {
        setShowDailyQuoteState(savedQuote === 'true');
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

  const setGreetingStyle = (s: GreetingStyle) => {
    setGreetingStyleState(s);
    AsyncStorage.setItem(GREETING_KEY, s).catch(() => {});
  };
  const setDensity = (d: Density) => {
    setDensityState(d);
    AsyncStorage.setItem(DENSITY_KEY, d).catch(() => {});
  };
  const setWeekStart = (w: WeekStart) => {
    setWeekStartState(w);
    AsyncStorage.setItem(WEEK_START_KEY, w).catch(() => {});
  };
  const setNumberFormat = (f: NumberFormat) => {
    setNumberFormatState(f);
    AsyncStorage.setItem(NUMBER_FORMAT_KEY, f).catch(() => {});
  };
  const setShowDailyQuote = (v: boolean) => {
    setShowDailyQuoteState(v);
    AsyncStorage.setItem(DAILY_QUOTE_KEY, String(v)).catch(() => {});
  };

  const value = useMemo<ThemeContextProps>(() => {
    const palette = palettes[paletteId];
    const colors = palette[theme];
    return {
      theme, toggleTheme,
      paletteId, setPaletteId,
      palette, colors,
      dashboardStyle, setDashboardStyle,
      greetingStyle, setGreetingStyle,
      density, setDensity,
      weekStart, setWeekStart,
      numberFormat, setNumberFormat,
      showDailyQuote, setShowDailyQuote,
    };
  }, [theme, paletteId, dashboardStyle, greetingStyle, density, weekStart, numberFormat, showDailyQuote]);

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
