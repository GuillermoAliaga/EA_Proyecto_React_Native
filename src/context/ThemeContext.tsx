import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme } from '../config/theme';
import type { ThemeColors } from '../config/theme';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
  isLoaded: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const STORAGE_KEY = 'ea.themeMode';
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  // Igual que en React Web (Kinetic Pulse Obsidian por defecto)
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((storedMode) => {
        if (
          active &&
          (storedMode === 'system' || storedMode === 'light' || storedMode === 'dark')
        ) {
          setModeState(storedMode);
        }
      })
      .catch((error: unknown) => {
        console.error('No se pudo cargar la preferencia de tema.', error);
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback(async (nextMode: ThemeMode) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, nextMode);
      setModeState(nextMode);
    } catch (error) {
      console.error('No se pudo guardar la preferencia de tema.', error);
      throw error;
    }
  }, []);

  const resolvedTheme: ResolvedTheme =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = resolvedTheme === 'dark';

  const toggleTheme = useCallback(async () => {
    await setMode(isDark ? 'light' : 'dark');
  }, [isDark, setMode]);

  const colors = isDark ? darkTheme.colors : lightTheme.colors;

  const value = useMemo(
    () => ({ mode, resolvedTheme, isDark, isLoaded, colors, setMode, toggleTheme }),
    [mode, resolvedTheme, isDark, isLoaded, colors, setMode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return context;
}
