import AsyncStorage from '@react-native-async-storage/async-storage';
import { isLocalServerUrl, type GeoPoint, type Locale, type TravelMode, type WeatherDay } from '@bussola/core';

import { translate } from './i18n';
import { loadServerUrl, type SuggestionPrefs } from './settings';

/**
 * Client delle API geografiche e di suggerimento del server Bussola
 * (proxy gratuito verso Nominatim, OSM routing, Overpass, Wikivoyage e AI opzionale).
 * I suggerimenti vengono salvati in cache locale per funzionare anche offline.
 */

export class GeoClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeoClientError';
  }
}

const HEALTH_TIMEOUT_LOCAL_MS = 6000;
// Un hosting gratuito (es. Render) mette il servizio in pausa dopo 15 minuti e può
// impiegare fino a un minuto per riavviarsi: al primo contatto aspettiamo di più.
const HEALTH_TIMEOUT_REMOTE_MS = 75_000;
const HEALTH_TTL_MS = 30_000;
/** Ultima verifica riuscita di `/api/health`, per URL del server. */
const reachableAt = new Map<string, number>();

/**
 * Verifica rapida che il server Bussola sia raggiungibile prima di una richiesta lunga.
 * In LAN, se il telefono non è sulla stessa rete del PC (o l'indirizzo è quello
 * dell'emulatore `10.0.2.2`), l'errore arriva in pochi secondi invece di restare
 * in attesa per 60. Per un server online il timeout è più lungo per consentire il risveglio.
 */
async function ensureServerReachable(base: string, locale: Locale, local: boolean): Promise<void> {
  if ((reachableAt.get(base) ?? 0) + HEALTH_TTL_MS > Date.now()) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), local ? HEALTH_TIMEOUT_LOCAL_MS : HEALTH_TIMEOUT_REMOTE_MS);
  try {
    const res = await fetch(`${base}/api/health`, { method: 'GET', signal: controller.signal });
    if (!res.ok) throw new Error(`health ${res.status}`);
    reachableAt.set(base, Date.now());
  } catch {
    reachableAt.delete(base);
    throw new GeoClientError(
      translate(locale, local ? 'geo.serverUnreachable' : 'geo.remoteUnreachable', { url: base }),
    );
  } finally {
    clearTimeout(timer);
  }
}

async function requestJson<T>(path: string, init: RequestInit | undefined, locale: Locale, timeoutMs: number): Promise<T> {
  const base = (await loadServerUrl()).replace(/\/+$/, '');
  const local = isLocalServerUrl(base);
  if (timeoutMs >= 30000) await ensureServerReachable(base, locale, local);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    clearTimeout(timer);
    reachableAt.delete(base);
    const name = (error as { name?: string } | null)?.name;
    if (name === 'AbortError' || name === 'TimeoutError') {
      throw new GeoClientError(translate(locale, 'geo.serverTimeout', { url: base }));
    }
    throw new GeoClientError(
      translate(locale, local ? 'geo.serverUnreachable' : 'geo.remoteUnreachable', { url: base }),
    );
  }
  clearTimeout(timer);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      typeof data === 'object' && data !== null && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : translate(locale, 'ai.client.httpError', { status: res.status });
    throw new GeoClientError(message);
  }
  return data as T;
}

// --- Ricerca luoghi ---

export interface PlaceSearchResult {
  name: string;
  label: string;
  lat: number;
  lng: number;
  type?: string;
}

export async function searchPlaces(query: string, locale: Locale): Promise<PlaceSearchResult[]> {
  const data = await requestJson<{ results?: PlaceSearchResult[] }>(
    `/api/geo/search?q=${encodeURIComponent(query)}&lang=${locale}`,
    { method: 'GET' },
    locale,
    15000,
  );
  return Array.isArray(data.results) ? data.results : [];
}

// --- Percorsi ---

export interface RouteInfo {
  distanceMeters: number;
  durationSeconds: number;
  estimated: boolean;
  source: 'osrm' | 'estimate';
  mode: TravelMode;
  /** Tracciato reale del percorso [lat, lng] (assente se stima locale o routing non disponibile). */
  geometry?: [number, number][];
}

/** Distanza e durata reali (o stimate) tra due punti. null se il server non è raggiungibile. */
export async function fetchRouteInfo(
  from: Pick<GeoPoint, 'lat' | 'lng'>,
  to: Pick<GeoPoint, 'lat' | 'lng'>,
  mode: TravelMode,
  locale: Locale,
): Promise<RouteInfo | null> {
  try {
    const params = `from=${from.lat.toFixed(6)},${from.lng.toFixed(6)}&to=${to.lat.toFixed(6)},${to.lng.toFixed(6)}&mode=${mode}&lang=${locale}`;
    return await requestJson<RouteInfo>(`/api/geo/route?${params}`, { method: 'GET' }, locale, 12000);
  } catch {
    return null;
  }
}

// --- Suggerimenti ---

export type PriceLevel = 1 | 2 | 3;

export interface TextSuggestion {
  name: string;
  description: string;
  priceLevel?: PriceLevel;
}

export interface PlaceSuggestion {
  name: string;
  kind: string;
  cuisine?: string;
  address?: string;
  lat: number;
  lng: number;
  priceLevel?: PriceLevel;
  rating?: number;
}

export interface FoodSuggestData {
  destination: string;
  locale: Locale;
  center: { lat: number; lng: number; label?: string } | null;
  dishes: TextSuggestion[];
  places: PlaceSuggestion[];
  generatedAt: string;
  sources: { dishes: 'ai' | 'wikivoyage' | 'none'; places: 'osm' | 'none' };
  ai: boolean;
}

export interface StaysSuggestData {
  destination: string;
  locale: Locale;
  center: { lat: number; lng: number; label?: string } | null;
  areas: TextSuggestion[];
  places: PlaceSuggestion[];
  generatedAt: string;
  sources: { areas: 'ai' | 'wikivoyage' | 'none'; places: 'osm' | 'none' };
  ai: boolean;
}

const SUGGESTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface CacheEnvelope<T> {
  key: string;
  data: T;
}

async function readSuggestionCache<T>(storageKey: string): Promise<CacheEnvelope<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const env = parsed as { key?: unknown; data?: unknown };
    if (typeof env.key !== 'string' || typeof env.data !== 'object' || env.data === null) return null;
    return { key: env.key, data: env.data as T };
  } catch {
    return null;
  }
}

async function writeSuggestionCache<T>(storageKey: string, key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify({ key, data }));
  } catch {
    // la cache è un'ottimizzazione: se non si salva, i suggerimenti arrivano comunque dal server
  }
}

function isFresh(data: { generatedAt?: string }): boolean {
  const time = data.generatedAt ? Date.parse(data.generatedAt) : NaN;
  return Number.isFinite(time) && Date.now() - time < SUGGESTION_TTL_MS;
}

function placeKey(base: Pick<GeoPoint, 'lat' | 'lng'> | null | undefined): string {
  return base ? `${base.lat.toFixed(2)},${base.lng.toFixed(2)}` : 'center';
}

export async function fetchFoodSuggestions(input: {
  tripId: string;
  destination: string;
  locale: Locale;
  base?: GeoPoint | null;
  refresh?: boolean;
  prefs?: SuggestionPrefs;
}): Promise<FoodSuggestData> {
  const { tripId, destination, locale, refresh } = input;
  const base = input.base ?? null;
  const prefs = input.prefs ?? { foodStyle: 'any', budget: 'any' };
  const prefsKey = `${prefs.foodStyle}:${prefs.budget}`;
  const matchKey = `${destination.toLocaleLowerCase('it-IT')}|${locale}|${placeKey(base)}|${prefsKey}`;
  const storageKey = `bussola.suggestions.v2.food.${tripId}`;
  const cached = await readSuggestionCache<FoodSuggestData>(storageKey);
  const cacheValid = Boolean(cached && cached.key === matchKey);
  if (!refresh && cacheValid && cached && isFresh(cached.data)) return cached.data;
  try {
    const data = await requestJson<FoodSuggestData>(
      '/api/suggest/food',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination,
          locale,
          ...(base ? { base: { lat: base.lat, lng: base.lng } } : {}),
          prefs,
          refresh: refresh === true,
        }),
      },
      locale,
      60000,
    );
    await writeSuggestionCache(storageKey, matchKey, data);
    return data;
  } catch (error) {
    // Offline o server non raggiungibile: usiamo l'ultima cache disponibile per questo viaggio.
    if (cacheValid && cached) return cached.data;
    throw error;
  }
}

export async function fetchStaysSuggestions(input: {
  tripId: string;
  destination: string;
  locale: Locale;
  refresh?: boolean;
}): Promise<StaysSuggestData> {
  const { tripId, destination, locale, refresh } = input;
  const matchKey = `${destination.toLocaleLowerCase('it-IT')}|${locale}`;
  const storageKey = `bussola.suggestions.v2.stays.${tripId}`;
  const cached = await readSuggestionCache<StaysSuggestData>(storageKey);
  const cacheValid = Boolean(cached && cached.key === matchKey);
  if (!refresh && cacheValid && cached && isFresh(cached.data)) return cached.data;
  try {
    const data = await requestJson<StaysSuggestData>(
      '/api/suggest/stays',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination, locale, refresh: refresh === true }),
      },
      locale,
      60000,
    );
    await writeSuggestionCache(storageKey, matchKey, data);
    return data;
  } catch (error) {
    if (cacheValid && cached) return cached.data;
    throw error;
  }
}

// --- Meteo (F9) ---

export interface WeatherData {
  destination: string;
  lat: number;
  lng: number;
  units: 'metric';
  days: WeatherDay[];
  generatedAt: string;
}

const WEATHER_TTL_MS = 3 * 60 * 60 * 1000;

/** Previsioni meteo della destinazione (Open-Meteo via server), con cache locale di 3 ore. */
export async function fetchWeather(
  destination: string,
  locale: Locale,
  opts?: { refresh?: boolean },
): Promise<WeatherData> {
  const clean = destination.trim();
  const storageKey = 'bussola.weather.v1';
  const matchKey = `${clean.toLocaleLowerCase('it-IT')}|${locale}`;
  const cached = await readSuggestionCache<WeatherData>(storageKey);
  const cacheValid = Boolean(cached && cached.key === matchKey);
  const fresh = cacheValid && cached ? Date.now() - Date.parse(cached.data.generatedAt) < WEATHER_TTL_MS : false;
  if (!opts?.refresh && cacheValid && cached && fresh) return cached.data;
  try {
    const data = await requestJson<WeatherData>(
      `/api/weather?destination=${encodeURIComponent(clean)}&lang=${locale}`,
      { method: 'GET' },
      locale,
      30000,
    );
    if (!data || !Array.isArray(data.days)) throw new GeoClientError(translate(locale, 'today.weatherUnavailable'));
    await writeSuggestionCache(storageKey, matchKey, data);
    return data;
  } catch (error) {
    if (cacheValid && cached) return cached.data;
    throw error;
  }
}

// --- Import prenotazioni ---

export interface BookingImportResult {
  title: string;
  fields: Record<string, string>;
  source: 'ai' | 'heuristic';
  textPreview: string;
}

export async function importBooking(
  input: { pdfBase64?: string; imageBase64?: string; mimeType?: string; text?: string; url?: string; filename?: string },
  locale: Locale,
): Promise<BookingImportResult> {
  return requestJson<BookingImportResult>(
    '/api/import/booking',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, locale }),
    },
    locale,
    60000,
  );
}
