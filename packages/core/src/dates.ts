import type { Locale } from './locale';
import type { Trip, TripStatus } from './types';

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateWords {
  monthsFull: string[];
  monthsShort: string[];
  weekdaysFull: string[];
  weekdayInitials: string[];
}

const WORDS: Record<Locale, DateWords> = {
  it: {
    monthsFull: [
      'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
      'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
    ],
    monthsShort: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
    weekdaysFull: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
    weekdayInitials: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
  },
  en: {
    monthsFull: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdaysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdayInitials: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  },
};

export function monthNames(locale: Locale = 'it'): string[] {
  return WORDS[locale].monthsFull;
}

export function monthNamesShort(locale: Locale = 'it'): string[] {
  return WORDS[locale].monthsShort;
}

export function weekdayInitials(locale: Locale = 'it'): string[] {
  return WORDS[locale].weekdayInitials;
}

/** Array italiani storici (mantenuti per compatibilità). */
export const MONTH_NAMES = WORDS.it.monthsFull;
export const MONTH_NAMES_SHORT = WORDS.it.monthsShort;
export const WEEKDAY_INITIALS = WORDS.it.weekdayInitials;

/** Converte una data ISO (YYYY-MM-DD) in Date locale a mezzanotte. null se non valida. */
export function parseISODate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const m = ISO_RE.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isValidISODate(iso: string | null | undefined): iso is string {
  return parseISODate(iso) !== null;
}

/** Data locale in formato YYYY-MM-DD. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Giorni interi da `fromISO` a `toISO` (positivo se toISO è nel futuro). */
export function daysBetween(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

/** es. "12 ago 2026" (it) / "12 Aug 2026" (en) */
export function formatDateIt(iso: string | null | undefined, locale: Locale = 'it'): string {
  const d = parseISODate(iso);
  if (!d) return '';
  return `${d.getDate()} ${WORDS[locale].monthsShort[d.getMonth()]} ${d.getFullYear()}`;
}

/** es. "12 agosto 2026" / "12 August 2026" */
export function formatDateLongIt(iso: string | null | undefined, locale: Locale = 'it'): string {
  const d = parseISODate(iso);
  if (!d) return '';
  return `${d.getDate()} ${WORDS[locale].monthsFull[d.getMonth()]} ${d.getFullYear()}`;
}

/** es. "sabato 12 agosto 2026" / "Wednesday 12 August 2026" */
export function formatFullDateIt(iso: string | null | undefined, locale: Locale = 'it'): string {
  const d = parseISODate(iso);
  if (!d) return '';
  return `${WORDS[locale].weekdaysFull[d.getDay()]} ${formatDateLongIt(iso, locale)}`;
}

export function weekdayIt(iso: string, locale: Locale = 'it'): string {
  const d = parseISODate(iso);
  return d ? WORDS[locale].weekdaysFull[d.getDay()] : '';
}

export function formatMonthYear(year: number, monthIndex: number, locale: Locale = 'it'): string {
  const name = WORDS[locale].monthsFull[monthIndex] ?? '';
  return `${name.charAt(0).toUpperCase() + name.slice(1)} ${year}`;
}

/** Intervallo leggibile: "12 – 18 ago 2026", "28 dic 2026 – 3 gen 2027", "Date da definire". */
export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  locale: Locale = 'it',
): string {
  const s = parseISODate(start);
  const e = parseISODate(end);
  const noDates = locale === 'en' ? 'Dates to be decided' : 'Date da definire';
  if (!s && !e) return noDates;
  if (s && !e) return locale === 'en' ? `From ${formatDateIt(start, locale)}` : `Dal ${formatDateIt(start, locale)}`;
  if (!s && e) return locale === 'en' ? `Until ${formatDateIt(end, locale)}` : `Fino al ${formatDateIt(end, locale)}`;
  if (!s || !e) return noDates;
  // Se l'intervallo è invertito mostriamo entrambe per intero.
  if (e.getTime() < s.getTime()) return `${formatDateIt(start, locale)} – ${formatDateIt(end, locale)}`;
  if (s.getTime() === e.getTime()) return formatDateIt(start, locale);
  const short = WORDS[locale].monthsShort;
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.getDate()} – ${e.getDate()} ${short[e.getMonth()]} ${e.getFullYear()}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()} ${short[s.getMonth()]} – ${e.getDate()} ${short[e.getMonth()]} ${e.getFullYear()}`;
  }
  return `${formatDateIt(start, locale)} – ${formatDateIt(end, locale)}`;
}

export type TripDateFields = Pick<Trip, 'startDate' | 'endDate'>;

export function getTripStatus(trip: TripDateFields, now: Date | string = new Date()): TripStatus {
  const today = typeof now === 'string' ? now : toISODate(now);
  const start = trip.startDate && isValidISODate(trip.startDate) ? trip.startDate : null;
  const endRaw = trip.endDate && isValidISODate(trip.endDate) ? trip.endDate : null;
  if (!start) {
    if (endRaw && today > endRaw) return 'past';
    return 'draft';
  }
  const end = endRaw && endRaw >= start ? endRaw : start;
  if (today < start) return 'upcoming';
  if (today > end) return 'past';
  return 'ongoing';
}

export interface TripStatusInfo {
  status: TripStatus;
  /** Breve etichetta per badge: "Tra 21 giorni", "In corso", "Concluso"… */
  label: string;
  /** Dettaglio: "Partenza 12 ago 2026", "Giorno 2 di 5"… */
  detail: string;
  /** Giorni al via (positivo), 0 se in corso, negativo se concluso, null se senza data. */
  days: number | null;
}

export function getTripStatusInfo(
  trip: TripDateFields,
  now: Date | string = new Date(),
  locale: Locale = 'it',
): TripStatusInfo {
  const today = typeof now === 'string' ? now : toISODate(now);
  const status = getTripStatus(trip, today);
  const en = locale === 'en';

  if (status === 'draft') {
    return {
      status,
      label: en ? 'Dates to be decided' : 'Date da definire',
      detail: en ? 'Add dates to start the countdown' : 'Aggiungi le date per il conto alla rovescia',
      days: null,
    };
  }
  const start = trip.startDate as string;
  const end = trip.endDate && isValidISODate(trip.endDate) && trip.endDate >= start ? trip.endDate : start;

  if (status === 'upcoming') {
    const days = daysBetween(today, start);
    return {
      status,
      label: en ? (days === 1 ? 'Leaving tomorrow' : `In ${days} days`) : days === 1 ? 'Domani si parte' : `Tra ${days} giorni`,
      detail: `${en ? 'Departure' : 'Partenza'} ${formatDateIt(start, locale)}`,
      days,
    };
  }

  if (status === 'ongoing') {
    const dayNumber = daysBetween(start, today) + 1;
    const total = daysBetween(start, end) + 1;
    let detail: string;
    if (total > 1) {
      detail = en ? `Day ${dayNumber} of ${total}` : `Giorno ${dayNumber} di ${total}`;
    } else {
      detail = en ? 'Travel day' : 'Giornata di viaggio';
    }
    if (total > 1 && today === end) {
      detail = en ? `Last day · day ${dayNumber} of ${total}` : `Ultimo giorno · giorno ${dayNumber} di ${total}`;
    }
    return {
      status,
      label: today === start ? (en ? 'Leaving today' : 'Si parte oggi') : en ? 'Ongoing' : 'In corso',
      detail,
      days: 0,
    };
  }

  const since = daysBetween(end, today);
  return {
    status,
    label: en ? 'Completed' : 'Concluso',
    detail:
      since <= 1
        ? en
          ? 'Trip completed'
          : 'Viaggio concluso'
        : en
          ? `Completed ${since} days ago`
          : `Concluso da ${since} giorni`,
    days: -since,
  };
}

/** Durata in giorni (inclusivi) oppure null se mancano le date. */
export function tripDurationDays(trip: TripDateFields): number | null {
  const s = trip.startDate && isValidISODate(trip.startDate) ? trip.startDate : null;
  const e = trip.endDate && isValidISODate(trip.endDate) ? trip.endDate : null;
  if (!s || !e || e < s) return null;
  return daysBetween(s, e) + 1;
}

export function nightsBetween(checkIn: string | null | undefined, checkOut: string | null | undefined): number | null {
  if (!isValidISODate(checkIn) || !isValidISODate(checkOut)) return null;
  const n = daysBetween(checkIn, checkOut);
  return n > 0 ? n : null;
}
