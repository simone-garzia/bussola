import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeLocale, type Locale } from '@bussola/core';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { en, it, type TranslationKey } from './translations';

const LOCALE_KEY = 'bussola.settings.locale.v1';

const CATALOGS: Record<Locale, Record<TranslationKey, string>> = { it, en };

export type TParams = Record<string, string | number>;

/** Traduzione utilizzabile anche fuori dai componenti React (lib, helper). */
export function translate(locale: Locale, key: TranslationKey, params?: TParams): string {
  let template = CATALOGS[locale]?.[key] ?? it[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${name}\\}`, 'g'), String(value));
    }
  }
  return template;
}

export interface I18nValue {
  locale: Locale;
  ready: boolean;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey, params?: TParams) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Provider della lingua dell'interfaccia (italiano predefinito, inglese).
 * La scelta viene salvata in AsyncStorage; i figli vengono mostrati solo dopo
 * la lettura della preferenza, così non c'è un lampeggio di lingua all'avvio.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('it');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(LOCALE_KEY);
        if (!cancelled && stored) setLocaleState(normalizeLocale(stored));
      } catch {
        // nessuna preferenza salvata: resta l'italiano
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_KEY, next).catch(() => undefined);
  }, []);

  const t = useCallback((key: TranslationKey, params?: TParams) => translate(locale, key, params), [locale]);

  const value = useMemo<I18nValue>(() => ({ locale, ready, setLocale, t }), [locale, ready, setLocale, t]);

  if (!ready) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n deve essere usato dentro <I18nProvider>.');
  return ctx;
}

export async function loadStoredLocale(): Promise<Locale> {
  try {
    return normalizeLocale(await AsyncStorage.getItem(LOCALE_KEY));
  } catch {
    return 'it';
  }
}
