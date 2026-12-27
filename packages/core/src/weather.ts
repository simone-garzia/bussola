import type { Locale } from './locale';

/** Giorno di previsione meteo (dati Open-Meteo, WMO weather code). */
export interface WeatherDay {
  /** Data ISO YYYY-MM-DD. */
  date: string;
  /** Codice WMO (0 sereno, 3 coperto, 45 nebbia, 51-67 pioggia, 71-77 neve, 80-82 rovesci, 95-99 temporale…). */
  code: number;
  /** Temperatura massima (°C). */
  tMax: number;
  /** Temperatura minima (°C). */
  tMin: number;
  /** Probabilità massima di precipitazioni (%). */
  precipitation: number | null;
}

/** Descrizione breve e icona a partire dal codice WMO. */
export function weatherInfo(code: number, locale: Locale = 'it'): { emoji: string; label: string } {
  const it = locale !== 'en';
  if (code === 0) return { emoji: '☀️', label: it ? 'Sereno' : 'Clear' };
  if (code === 1) return { emoji: '🌤️', label: it ? 'Prevalentemente sereno' : 'Mostly clear' };
  if (code === 2) return { emoji: '⛅', label: it ? 'Parzialmente nuvoloso' : 'Partly cloudy' };
  if (code === 3) return { emoji: '☁️', label: it ? 'Nuvoloso' : 'Overcast' };
  if (code === 45 || code === 48) return { emoji: '🌫️', label: it ? 'Nebbia' : 'Fog' };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', label: it ? 'Pioviggine' : 'Drizzle' };
  if (code >= 61 && code <= 67) return { emoji: '🌧️', label: it ? 'Pioggia' : 'Rain' };
  if (code >= 71 && code <= 77) return { emoji: '🌨️', label: it ? 'Neve' : 'Snow' };
  if (code >= 80 && code <= 82) return { emoji: '🌦️', label: it ? 'Rovesci' : 'Showers' };
  if (code === 85 || code === 86) return { emoji: '🌨️', label: it ? 'Rovesci di neve' : 'Snow showers' };
  if (code >= 95) return { emoji: '⛈️', label: it ? 'Temporale' : 'Thunderstorm' };
  return { emoji: '🌡️', label: it ? 'Variabile' : 'Variable' };
}
