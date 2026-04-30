import React, { createContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';

export type ThemeType = 'light' | 'dark';

interface ThemeContextProps {
  theme: ThemeType;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextProps>({
  theme: 'dark',
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = useState<ThemeType>('dark');

  useEffect(() => {
    AsyncStorage.getItem('@nutrino_theme').then((savedTheme) => {
      if (savedTheme) {
        setTheme(savedTheme as ThemeType);
        SystemUI.setBackgroundColorAsync(savedTheme === 'dark' ? '#0b1120' : '#ffffff');
      } else if (systemColorScheme) {
        setTheme(systemColorScheme);
        SystemUI.setBackgroundColorAsync(systemColorScheme === 'dark' ? '#0b1120' : '#ffffff');
      }
    });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const newTheme = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem('@nutrino_theme', newTheme);
      SystemUI.setBackgroundColorAsync(newTheme === 'dark' ? '#0b1120' : '#ffffff');
      return newTheme;
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
