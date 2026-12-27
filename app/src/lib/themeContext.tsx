import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, typography, type Palette, type ThemeMode } from './theme';

/**
 * Tema dell'app (U1): Chiaro / Scuro / Sistema.
 * La scelta viene salvata in AsyncStorage; le palette sono due insiemi di colori
 * semantici dedicati (non un inverso), così il contrasto resta leggibile in entrambi.
 */

const THEME_KEY = 'bussola.settings.theme.v1';

export type Typography = ReturnType<typeof typography>;

export interface ThemeValue {
  colors: Palette;
  type: Typography;
  mode: ThemeMode;
  scheme: 'light' | 'dark';
  dark: boolean;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function normalizeThemeMode(raw: unknown): ThemeMode {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (!cancelled && stored) setModeState(normalizeThemeMode(stored));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(normalizeThemeMode(next));
    AsyncStorage.setItem(THEME_KEY, normalizeThemeMode(next)).catch(() => undefined);
  }, []);

  const scheme: 'light' | 'dark' = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeValue>(() => {
    const palette = scheme === 'dark' ? darkColors : lightColors;
    return {
      colors: palette,
      type: typography(palette),
      mode,
      scheme,
      dark: scheme === 'dark',
      setMode,
    };
  }, [scheme, mode, setMode]);

  // Web/PWA: aggiorna il colore della barra di stato/toolbar del browser e di iOS standalone.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', value.colors.bg);
  }, [value.colors.bg]);

  if (!ready) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme deve essere usato dentro <ThemeProvider>.');
  return ctx;
}

/** Crea gli stili del componente dalla palette corrente, ricalcolandoli solo al cambio tema. */
export function useThemedStyles<T>(factory: (colors: Palette) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
