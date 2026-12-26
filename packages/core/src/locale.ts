/** Lingue supportate dall'interfaccia (italiano predefinito, inglese). */
export type Locale = 'it' | 'en';

export const DEFAULT_LOCALE: Locale = 'it';
export const SUPPORTED_LOCALES: Locale[] = ['it', 'en'];

export function normalizeLocale(value: unknown): Locale {
  return value === 'en' ? 'en' : 'it';
}

/** Etichetta nativa della lingua (sempre mostrata nella propria lingua). */
export function localeLabel(locale: Locale): string {
  return locale === 'en' ? 'English' : 'Italiano';
}
