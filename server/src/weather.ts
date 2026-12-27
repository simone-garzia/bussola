import { normalizeLocale, type Locale, type WeatherDay } from '@bussola/core';

import { createJsonCache, type JsonCache } from './cache';
import { RequestError } from './chat';
import { type ServerConfig } from './config';
import { geocodeDestination, type GeoDeps } from './geo';

/**
 * Previsioni meteo gratuite (Open-Meteo, nessuna chiave) per la destinazione del viaggio.
 * Il server geocodifica la destinazione (Nominatim, cache 30 g) e mette in cache il meteo 3 ore.
 */

export interface WeatherResponse {
  destination: string;
  lat: number;
  lng: number;
  units: 'metric';
  days: WeatherDay[];
  generatedAt: string;
}

const WEATHER_TTL_MS = 3 * 60 * 60 * 1000;
const WEATHER_TIMEOUT_MS = 8000;
const DEFAULT_OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const fallbackCache = createJsonCache();

function msg(locale: Locale, key: 'missing' | 'unavailable' | 'geo'): string {
  const table = {
    missing: {
      it: 'Aggiungi una destinazione al viaggio per vedere il meteo.',
      en: 'Add a destination to the trip to see the weather.',
    },
    geo: {
      it: 'Non riesco a trovare la destinazione per il meteo. Controlla il nome della destinazione.',
      en: 'I can’t find the destination for the weather. Check the destination name.',
    },
    unavailable: {
      it: 'Servizio meteo non disponibile. Riprova tra poco.',
      en: 'Weather service unavailable. Please try again shortly.',
    },
  } as const;
  return table[key][locale];
}

export async function handleWeather(
  config: ServerConfig,
  query: { destination?: string; lang?: string },
  deps: GeoDeps = {},
): Promise<WeatherResponse> {
  const locale = normalizeLocale(query.lang);
  const destination = (query.destination ?? '').trim().slice(0, 120);
  if (destination.length < 2) throw new RequestError(msg(locale, 'missing'), 400, 'missing_destination');
  const cache: JsonCache = deps.cache ?? fallbackCache;
  const now = deps.now ? deps.now() : Date.now();

  const point = await geocodeDestination(config, destination, locale, deps);
  if (!point) throw new RequestError(msg(locale, 'geo'), 502, 'geo_unavailable');

  const key = `weather:v1:${point.lat.toFixed(2)},${point.lng.toFixed(2)}`;
  const cached = cache.get<WeatherResponse>(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    latitude: point.lat.toFixed(4),
    longitude: point.lng.toFixed(4),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '16',
  });
  const base = (config.openMeteoUrl ?? DEFAULT_OPEN_METEO_URL).replace(/\/+$/, '');
  const fetchImpl = deps.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init));
  let data: unknown;
  try {
    const res = await fetchImpl(`${base}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    throw new RequestError(msg(locale, 'unavailable'), 502, 'weather_unavailable');
  }

  const daily = (data as { daily?: Record<string, unknown[]> } | null)?.daily;
  const dates = Array.isArray(daily?.time) ? daily.time : [];
  const days: WeatherDay[] = [];
  for (let i = 0; i < dates.length; i += 1) {
    const date = String(dates[i]);
    const code = Number(daily?.weather_code?.[i]);
    const tMax = Number(daily?.temperature_2m_max?.[i]);
    const tMin = Number(daily?.temperature_2m_min?.[i]);
    if (!Number.isFinite(code) || !Number.isFinite(tMax) || !Number.isFinite(tMin)) continue;
    const precipRaw = Number(daily?.precipitation_probability_max?.[i]);
    days.push({
      date,
      code: Math.round(code),
      tMax: Math.round(tMax * 10) / 10,
      tMin: Math.round(tMin * 10) / 10,
      precipitation: Number.isFinite(precipRaw) ? Math.max(0, Math.min(100, Math.round(precipRaw))) : null,
    });
  }
  const response: WeatherResponse = {
    destination,
    lat: point.lat,
    lng: point.lng,
    units: 'metric',
    days,
    generatedAt: new Date(now).toISOString(),
  };
  cache.set(key, response, WEATHER_TTL_MS);
  return response;
}
