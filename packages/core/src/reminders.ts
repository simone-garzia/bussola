import { isValidISODate } from './dates';
import type { Locale } from './locale';
import type { Item, ItemReminder } from './types';

/**
 * Promemoria locali: funzioni pure per calcolare quando deve scattare la notifica
 * di un elemento a partire dai suoi campi (date e time, es. prenotazioni e visite).
 */

export const DEFAULT_REMINDER_MINUTES = 1440; // un giorno prima
export const MAX_REMINDER_MINUTES = 60 * 24 * 60; // 60 giorni

export interface ReminderPreset {
  id: string;
  minutesBefore: number;
  it: string;
  en: string;
}

export const REMINDER_PRESETS: ReminderPreset[] = [
  { id: '1w', minutesBefore: 10080, it: '1 settimana prima', en: '1 week before' },
  { id: '2d', minutesBefore: 2880, it: '2 giorni prima', en: '2 days before' },
  { id: '1d', minutesBefore: 1440, it: '1 giorno prima', en: '1 day before' },
  { id: '3h', minutesBefore: 180, it: '3 ore prima', en: '3 hours before' },
  { id: '1h', minutesBefore: 60, it: '1 ora prima', en: '1 hour before' },
];

/** Data/ora locale dell'evento descritto dai campi `date` (YYYY-MM-DD) e `time` (HH:MM). */
export function parseEventDateTime(fields: Record<string, string>): Date | null {
  const date = fields.date;
  if (!date || !isValidISODate(date)) return null;
  let hours = 9;
  let minutes = 0;
  const time = (fields.time ?? '').trim();
  const match = /^(\d{1,2})[:.](\d{2})/.exec(time);
  if (match) {
    const h = Number.parseInt(match[1], 10);
    const m = Number.parseInt(match[2], 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      hours = h;
      minutes = m;
    }
  }
  const [year, month, day] = date.split('-').map((part) => Number.parseInt(part, 10));
  const result = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (Number.isNaN(result.getTime())) return null;
  return result;
}

/** Quando deve scattare il promemoria (data/ora locale del dispositivo), oppure null. */
export function computeReminderDate(item: Pick<Item, 'fields' | 'reminder'>): Date | null {
  if (!item.reminder) return null;
  const event = parseEventDateTime(item.fields);
  if (!event) return null;
  return new Date(event.getTime() - item.reminder.minutesBefore * 60_000);
}

/** Etichetta leggibile di un intervallo: «1 giorno prima», «3 ore prima», «45 minuti prima». */
export function formatReminderOffset(minutesBefore: number, locale: Locale = 'it'): string {
  const en = locale === 'en';
  const preset = REMINDER_PRESETS.find((p) => p.minutesBefore === minutesBefore);
  if (preset) return en ? preset.en : preset.it;
  const safe = Math.max(1, Math.round(minutesBefore));
  if (safe % 1440 === 0) {
    const days = safe / 1440;
    if (en) return days === 1 ? '1 day before' : `${days} days before`;
    return days === 1 ? '1 giorno prima' : `${days} giorni prima`;
  }
  if (safe % 60 === 0) {
    const hours = safe / 60;
    if (en) return hours === 1 ? '1 hour before' : `${hours} hours before`;
    return hours === 1 ? '1 ora prima' : `${hours} ore prima`;
  }
  if (en) return safe === 1 ? '1 minute before' : `${safe} minutes before`;
  return safe === 1 ? '1 minuto prima' : `${safe} minuti prima`;
}

/** Crea un promemoria validato (minuti prima dell'evento). */
export function createReminder(minutesBefore: number): ItemReminder | null {
  if (!Number.isFinite(minutesBefore)) return null;
  const rounded = Math.round(minutesBefore);
  if (rounded < 1 || rounded > MAX_REMINDER_MINUTES) return null;
  return { minutesBefore: rounded };
}
