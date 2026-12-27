import {
  estimateRoute,
  normalizeLocale,
  type GeoPoint,
  type Locale,
  type TravelMode,
} from '@bussola/core';

import type { ProviderFetch } from './ai';
import { createJsonCache, type JsonCache } from './cache';
import { RequestError } from './chat';
import {
  DEFAULT_GEO_USER_AGENT,
  DEFAULT_NOMINATIM_URL,
  DEFAULT_ROUTING_URL,
  type ServerConfig,
} from './config';

/**
 * Proxy geografico gratuito e senza API key:
 * - ricerca luoghi con Nominatim (OpenStreetMap), con cache e rate limit;
 * - distanze/tempi con il servizio di routing FOSSGIS (OSRM), con fallback a stima locale.
 */

export interface GeoDeps {
  fetchImpl?: ProviderFetch;
  cache?: JsonCache;
  now?: () => number;
  /** Intervallo minimo tra due chiamate a Nominatim (policy: max 1 req/s). */
  nominatimMinIntervalMs?: number;
  /** true = ignora le voci già in cache e richiede dati freschi (pulsante «Aggiorna»). */
  fresh?: boolean;
}

export interface PlaceResult {
  name: string;
  label: string;
  lat: number;
  lng: number;
  type?: string;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  /** true se è una stima in linea d'aria (routing non disponibile). */
  estimated: boolean;
  source: 'osrm' | 'estimate';
  mode: TravelMode;
  /** Tracciato del percorso reale come coppie [lat, lng] (solo quando il routing risponde). */
  geometry?: [number, number][];
}

const MAX_GEOMETRY_POINTS = 600;

/** Converte le coordinate GeoJSON [lng, lat] di OSRM in coppie [lat, lng] arrotondate e senza eccesso di punti. */
function parseGeometry(raw: unknown): [number, number][] | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const coords = (raw as { coordinates?: unknown }).coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return undefined;
  const points: [number, number][] = [];
  for (const entry of coords) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const lng = Number(entry[0]);
    const lat = Number(entry[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;
    points.push([Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]);
  }
  if (points.length < 2) return undefined;
  if (points.length <= MAX_GEOMETRY_POINTS) return points;
  const step = Math.ceil(points.length / MAX_GEOMETRY_POINTS);
  const thin: [number, number][] = [];
  for (let i = 0; i < points.length; i += step) thin.push(points[i]);
  const last = points[points.length - 1];
  const thinLast = thin[thin.length - 1];
  if (thinLast[0] !== last[0] || thinLast[1] !== last[1]) thin.push(last);
  return thin;
}

const SEARCH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ROUTE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ESTIMATE_TTL_MS = 60 * 60 * 1000;
const NOMINATIM_TIMEOUT_MS = 8000;
const ROUTING_TIMEOUT_MS = 8000;
const DEFAULT_NOMINATIM_INTERVAL_MS = 1100;

const memoryCache = createJsonCache();

function cacheOf(deps: GeoDeps): JsonCache {
  return deps.cache ?? memoryCache;
}

function fetchOf(deps: GeoDeps): ProviderFetch {
  return deps.fetchImpl ?? ((input, init) => fetch(input, init));
}

function nowOf(deps: GeoDeps): number {
  return deps.now ? deps.now() : Date.now();
}

function geoMessage(lang: Locale, key: 'unavailable' | 'missingQuery' | 'badPoint' | 'badMode'): string {
  const messages = {
    unavailable: {
      it: 'Servizio di ricerca luoghi non disponibile. Riprova tra poco.',
      en: 'Place search service unavailable. Please try again shortly.',
    },
    missingQuery: {
      it: 'Scrivi almeno due caratteri da cercare (es. un indirizzo o un luogo).',
      en: 'Type at least two characters to search for (e.g. an address or a place).',
    },
    badPoint: {
      it: 'Coordinate non valide: usa il formato lat,lng.',
      en: 'Invalid coordinates: use the lat,lng format.',
    },
    badMode: {
      it: 'Mezzo di trasporto non valido (walking, driving, cycling, transit).',
      en: 'Invalid travel mode (walking, driving, cycling, transit).',
    },
  } as const;
  return messages[key][lang];
}

// --- Rate limit globale per Nominatim (le policy chiedono max 1 richiesta/secondo) ---

let nominatimChain: Promise<void> = Promise.resolve();
let lastNominatimAt = 0;

async function throttledNominatim(
  fetchImpl: ProviderFetch,
  url: string,
  init: RequestInit,
  minIntervalMs: number,
): Promise<Response> {
  let release!: () => void;
  const previous = nominatimChain;
  nominatimChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const wait = lastNominatimAt + minIntervalMs - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimAt = Date.now();
    return await fetchImpl(url, init);
  } finally {
    release();
  }
}

/** Ricerca luoghi su Nominatim (risultati in cache 30 giorni). Lancia RequestError se il servizio non risponde. */
export async function searchPlaces(
  config: ServerConfig,
  query: string,
  lang: Locale,
  limit: number,
  deps: GeoDeps = {},
): Promise<PlaceResult[]> {
  const clean = query.trim().slice(0, 200);
  if (clean.length < 2) throw new RequestError(geoMessage(lang, 'missingQuery'), 400, 'missing_query');
  const safeLimit = Math.min(8, Math.max(1, Math.round(limit)));
  const cache = cacheOf(deps);
  const cacheKey = `nominatim:v1:${lang}:${safeLimit}:${clean.toLocaleLowerCase('it-IT')}`;
  const cached = deps.fresh ? undefined : cache.get<PlaceResult[]>(cacheKey);
  if (cached) return cached;

  const base = (config.nominatimUrl ?? DEFAULT_NOMINATIM_URL).replace(/\/+$/, '');
  const url = `${base}/search?format=jsonv2&addressdetails=0&limit=${safeLimit}&accept-language=${lang}&q=${encodeURIComponent(clean)}`;
  const headers = {
    'User-Agent': config.geoUserAgent ?? DEFAULT_GEO_USER_AGENT,
    'Accept-Language': lang,
    Accept: 'application/json',
  };
  let data: unknown;
  try {
    const res = await throttledNominatim(
      fetchOf(deps),
      url,
      { method: 'GET', headers, signal: AbortSignal.timeout(NOMINATIM_TIMEOUT_MS) },
      deps.nominatimMinIntervalMs ?? DEFAULT_NOMINATIM_INTERVAL_MS,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    throw new RequestError(geoMessage(lang, 'unavailable'), 502, 'geo_unavailable');
  }
  const results: PlaceResult[] = [];
  if (Array.isArray(data)) {
    for (const entry of data) {
      if (typeof entry !== 'object' || entry === null) continue;
      const e = entry as Record<string, unknown>;
      const lat = Number(e.lat);
      const lng = Number(e.lon);
      const label = typeof e.display_name === 'string' ? e.display_name.slice(0, 240).trim() : '';
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !label) continue;
      const rawName = typeof e.name === 'string' ? e.name.trim() : '';
      results.push({
        name: (rawName || label.split(',')[0] || label).slice(0, 120),
        label,
        lat: Math.round(lat * 1e6) / 1e6,
        lng: Math.round(lng * 1e6) / 1e6,
        ...(typeof e.type === 'string' ? { type: e.type.slice(0, 40) } : {}),
      });
    }
  }
  cache.set(cacheKey, results, SEARCH_TTL_MS);
  return results;
}

export async function handleGeoSearch(
  config: ServerConfig,
  query: { q?: string; lang?: string; limit?: string },
  deps: GeoDeps = {},
): Promise<{ query: string; lang: Locale; results: PlaceResult[] }> {
  const lang = normalizeLocale(query.lang);
  const q = (query.q ?? '').trim();
  const limit = Number.parseInt(query.limit ?? '5', 10);
  const results = await searchPlaces(config, q, lang, Number.isFinite(limit) ? limit : 5, deps);
  return { query: q, lang, results };
}

/** Coordinate del centro di una destinazione (primo risultato Nominatim), oppure null. */
export async function geocodeDestination(
  config: ServerConfig,
  destination: string,
  lang: Locale,
  deps: GeoDeps = {},
): Promise<GeoPoint | null> {
  try {
    const results = await searchPlaces(config, destination, lang, 1, deps);
    const first = results[0];
    if (!first) return null;
    return {
      lat: first.lat,
      lng: first.lng,
      label: first.label,
      source: 'search',
      fetchedAt: new Date(nowOf(deps)).toISOString(),
    };
  } catch {
    return null;
  }
}

const MODE_PATHS: Record<Exclude<TravelMode, 'transit'>, string> = {
  walking: 'routed-foot/route/v1/foot',
  cycling: 'routed-bike/route/v1/bike',
  driving: 'routed-car/route/v1/driving',
};

function parsePoint(raw: string | undefined | null, lang: Locale): { lat: number; lng: number } {
  const match = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec((raw ?? '').trim());
  if (!match) throw new RequestError(geoMessage(lang, 'badPoint'), 400, 'bad_point');
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new RequestError(geoMessage(lang, 'badPoint'), 400, 'bad_point');
  }
  return { lat, lng };
}

/** Distanza e durata tra due punti: routing FOSSGIS/OSRM con cache, altrimenti stima locale. */
export async function handleGeoRoute(
  config: ServerConfig,
  query: { from?: string; to?: string; mode?: string; lang?: string },
  deps: GeoDeps = {},
): Promise<RouteResult> {
  const lang = normalizeLocale(query.lang);
  const from = parsePoint(query.from, lang);
  const to = parsePoint(query.to, lang);
  const modeRaw = (query.mode ?? 'walking').toLowerCase();
  if (!['walking', 'driving', 'cycling', 'transit'].includes(modeRaw)) {
    throw new RequestError(geoMessage(lang, 'badMode'), 400, 'bad_mode');
  }
  const mode = modeRaw as TravelMode;
  const cache = cacheOf(deps);
  const cacheKey = `route:v1:${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)};${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
  const cached = cache.get<RouteResult>(cacheKey);
  if (cached) return cached;

  const fallback = (): RouteResult => ({
    ...estimateRoute(from, to, mode),
    source: 'estimate',
    mode,
  });

  if (mode === 'transit') {
    // Il routing pubblico gratuito non copre i mezzi pubblici: stima + link Google Maps nell'app.
    const estimate = fallback();
    cache.set(cacheKey, estimate, ESTIMATE_TTL_MS);
    return estimate;
  }

  const base = (config.routingUrl ?? DEFAULT_ROUTING_URL).replace(/\/+$/, '');
  const url = `${base}/${MODE_PATHS[mode]}/${from.lng.toFixed(6)},${from.lat.toFixed(6)};${to.lng.toFixed(6)},${to.lat.toFixed(6)}?overview=full&geometries=geojson&alternatives=false&steps=false`;
  try {
    const res = await fetchOf(deps)(url, {
      method: 'GET',
      headers: {
        'User-Agent': config.geoUserAgent ?? DEFAULT_GEO_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(ROUTING_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    const route = (data as { routes?: { distance?: unknown; duration?: unknown; geometry?: unknown }[] } | null)?.routes?.[0];
    const distance = Number(route?.distance);
    const duration = Number(route?.duration);
    if (!Number.isFinite(distance) || !Number.isFinite(duration) || distance < 0 || duration < 0) {
      throw new Error('bad route');
    }
    const geometry = parseGeometry(route?.geometry);
    const result: RouteResult = {
      distanceMeters: Math.round(distance),
      durationSeconds: Math.round(duration),
      estimated: false,
      source: 'osrm',
      mode,
      ...(geometry ? { geometry } : {}),
    };
    cache.set(cacheKey, result, ROUTE_TTL_MS);
    return result;
  } catch {
    const estimate = fallback();
    cache.set(cacheKey, estimate, ESTIMATE_TTL_MS);
    return estimate;
  }
}
