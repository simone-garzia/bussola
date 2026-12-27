import type { Locale } from './locale';
import type { GeoPoint, Trip } from './types';

/**
 * Funzioni geografiche pure (nessuna rete): distanze, stime di percorrenza e
 * link universali a Google Maps / Apple Maps (gratuiti, senza API key).
 */

export type TravelMode = 'walking' | 'driving' | 'transit' | 'cycling';

export const TRAVEL_MODES: TravelMode[] = ['walking', 'driving', 'transit', 'cycling'];

const EARTH_RADIUS_M = 6_371_000;

export function isValidGeo(value: unknown): value is GeoPoint {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const g = value as Record<string, unknown>;
  return (
    typeof g.lat === 'number' &&
    typeof g.lng === 'number' &&
    Number.isFinite(g.lat) &&
    Number.isFinite(g.lng) &&
    g.lat >= -90 &&
    g.lat <= 90 &&
    g.lng >= -180 &&
    g.lng <= 180
  );
}

/** Distanza in linea d'aria (metri) tra due punti (formula dell'emisenoverso). */
export function haversineMeters(a: Pick<GeoPoint, 'lat' | 'lng'>, b: Pick<GeoPoint, 'lat' | 'lng'>): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))));
}

function formatNumber(value: number, locale: Locale, digits: number): string {
  const fixed = value.toFixed(digits);
  return locale === 'en' ? fixed : fixed.replace('.', ',');
}

/** Distanza leggibile: «850 m», «1,8 km» (IT) / «1.8 km» (EN). */
export function formatDistance(meters: number, locale: Locale = 'it'): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) {
    const rounded = meters < 100 ? Math.round(meters / 10) * 10 : Math.round(meters / 50) * 50;
    return `${rounded} m`;
  }
  const km = meters / 1000;
  if (km >= 10) return `${Math.round(km)} km`;
  return `${formatNumber(km, locale, 1)} km`;
}

/** Durata leggibile: «22 min», «1 h 05 min» (IT) / «1 h 5 min» (EN). */
export function formatDuration(seconds: number, locale: Locale = 'it'): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours} h`;
  return locale === 'en' ? `${hours} h ${minutes} min` : `${hours} h ${String(minutes).padStart(2, '0')} min`;
}

/** Velocità medie prudenti usate per le stime quando il routing non è disponibile. */
const MODE_SPEED_KMH: Record<TravelMode, number> = {
  walking: 4.5,
  cycling: 14,
  driving: 28,
  transit: 18,
};

/** Fattore di tortuosità: la strada è più lunga della linea d'aria. */
const MODE_DETOUR: Record<TravelMode, number> = {
  walking: 1.3,
  cycling: 1.3,
  driving: 1.35,
  transit: 1.45,
};

export interface RouteEstimate {
  distanceMeters: number;
  durationSeconds: number;
  /** true se è una stima in linea d'aria, false se arriva da un servizio di routing. */
  estimated: boolean;
}

/** Stima locale di distanza e durata a partire dalla linea d'aria (nessuna rete). */
export function estimateRoute(
  from: Pick<GeoPoint, 'lat' | 'lng'>,
  to: Pick<GeoPoint, 'lat' | 'lng'>,
  mode: TravelMode = 'walking',
): RouteEstimate {
  const air = haversineMeters(from, to);
  const distanceMeters = Math.round(air * MODE_DETOUR[mode]);
  const durationSeconds = Math.round((distanceMeters / 1000 / MODE_SPEED_KMH[mode]) * 3600);
  return { distanceMeters, durationSeconds, estimated: true };
}

function coords(point: Pick<GeoPoint, 'lat' | 'lng'>): string {
  return `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`;
}

/**
 * Link universale di Google Maps per un itinerario (gratuito, senza API key).
 * Apre l'app Google Maps su iOS/Android o il sito sul web.
 */
export function googleMapsDirectionsUrl(
  origin: Pick<GeoPoint, 'lat' | 'lng'> | null | undefined,
  destination: Pick<GeoPoint, 'lat' | 'lng'>,
  mode: TravelMode = 'walking',
): string {
  const params = ['api=1', `destination=${coords(destination)}`, `travelmode=${mode}`];
  if (origin) params.splice(1, 0, `origin=${coords(origin)}`);
  return `https://www.google.com/maps/dir/?${params.join('&')}`;
}

/** Link universale di Google Maps su un singolo luogo. */
export function googleMapsPlaceUrl(point: Pick<GeoPoint, 'lat' | 'lng'>, label?: string): string {
  const query = label ? `${label} ${coords(point)}` : coords(point);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Ricerca generica su Google Maps (es. «hotel Montmartre Parigi»). */
export function googleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Link Google Maps per un percorso con più tappe (fino a 9 punti intermedi).
 * Gratuito, senza API key; apre l'app o il sito con l'itinerario pronto.
 */
export function googleMapsRouteUrl(points: Pick<GeoPoint, 'lat' | 'lng'>[], mode: TravelMode = 'walking'): string | null {
  if (!points.length) return null;
  if (points.length === 1) return googleMapsPlaceUrl(points[0]);
  const origin = points[0];
  const destination = points[points.length - 1];
  const middle = points.slice(1, -1).slice(0, 9);
  let url = `https://www.google.com/maps/dir/?api=1&origin=${coords(origin)}&destination=${coords(destination)}&travelmode=${mode}`;
  if (middle.length) url += `&waypoints=${encodeURIComponent(middle.map(coords).join('|'))}`;
  return url;
}

/** Link Apple Maps per un itinerario (utile su iPhone). */
export function appleMapsDirectionsUrl(
  origin: Pick<GeoPoint, 'lat' | 'lng'> | null | undefined,
  destination: Pick<GeoPoint, 'lat' | 'lng'>,
  mode: TravelMode = 'walking',
): string {
  const dirflg: Record<TravelMode, string> = { walking: 'w', driving: 'd', transit: 'r', cycling: 'w' };
  const params = [`daddr=${coords(destination)}`, `dirflg=${dirflg[mode]}`];
  if (origin) params.push(`saddr=${coords(origin)}`);
  return `https://maps.apple.com/?${params.join('&')}`;
}

/** Punto di riferimento del viaggio per distanze e indicazioni: il primo alloggio geolocalizzato. */
export function findTripBase(trip: Pick<Trip, 'sections'>): GeoPoint | null {
  const lodging = trip.sections.find((section) => section.type === 'lodging');
  if (lodging) {
    const stay = lodging.items.find((item) => item.geo);
    if (stay?.geo) return stay.geo;
  }
  for (const section of trip.sections) {
    const item = section.items.find((entry) => entry.geo);
    if (item?.geo) return item.geo;
  }
  return null;
}

/** Etichetta compatta di una tratta: «~ 1,8 km · 22 min a piedi» (oltre 30 km solo la distanza). */export function formatRouteEstimate(
  estimate: { distanceMeters: number; durationSeconds: number },
  mode: TravelMode = 'walking',
  locale: Locale = 'it',
): string {
  const distance = `~ ${formatDistance(estimate.distanceMeters, locale)}`;
  if (estimate.distanceMeters > 30000) return distance;
  return `${distance} · ${formatDuration(estimate.durationSeconds, locale)} ${travelModeLabel(mode, locale)}`;
}

/** Etichetta breve del mezzo di trasporto. */
export function travelModeLabel(mode: TravelMode, locale: Locale = 'it'): string {
  const labels: Record<TravelMode, { it: string; en: string }> = {
    walking: { it: 'a piedi', en: 'on foot' },
    driving: { it: 'in auto', en: 'by car' },
    transit: { it: 'mezzi pubblici', en: 'public transport' },
    cycling: { it: 'in bici', en: 'by bike' },
  };
  return locale === 'en' ? labels[mode].en : labels[mode].it;
}
