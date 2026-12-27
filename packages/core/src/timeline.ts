import { addDaysISO, isValidISODate } from './dates';
import type { Locale } from './locale';
import { sectionDisplayTitle } from './templates';
import type { GeoPoint, Item, Section, SectionType, Trip } from './types';

/**
 * Agenda del viaggio: trasforma gli elementi delle sezioni in eventi datati
 * (voli, check-in/out, spostamenti, prenotazioni, elementi flessibili) usati
 * dalla vista «Oggi», dalla timeline giorno per giorno e dall'export calendario.
 */

export type AgendaEventType = 'flight' | 'flightArrival' | 'checkIn' | 'checkOut' | 'transport' | 'booking' | 'flexible';

export interface AgendaEvent {
  /** Chiave stabile: sectionId:itemId:type. */
  key: string;
  sectionId: string;
  sectionType: SectionType;
  sectionTitle: string;
  sectionIcon: string;
  itemId: string;
  title: string;
  type: AgendaEventType;
  /** Data ISO YYYY-MM-DD. */
  date: string;
  /** Orario HH:MM (24h) oppure null se l'evento è senza orario. */
  time: string | null;
  /** true per impegni con orario certo (voli, prenotazioni, spostamenti, check-in/out). */
  fixed: boolean;
  geo?: GeoPoint;
  fields: Record<string, string>;
  notes: string;
  reminderMinutes?: number;
}

export function parseTimeField(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const match = /^\s*(\d{1,2})[:.](\d{2})/.exec(raw);
  if (!match) return null;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeToMinutes(time: string | null | undefined): number | null {
  const normalized = parseTimeField(time);
  if (!normalized) return null;
  const [h, m] = normalized.split(':').map((part) => Number.parseInt(part, 10));
  return h * 60 + m;
}

function makeEvent(
  trip: Trip,
  section: Section,
  item: Item,
  type: AgendaEventType,
  date: string,
  time: string | null,
  fixed: boolean,
  locale: Locale,
): AgendaEvent {
  const event: AgendaEvent = {
    key: `${section.id}:${item.id}:${type}`,
    sectionId: section.id,
    sectionType: section.type,
    sectionTitle: sectionDisplayTitle(section, locale),
    sectionIcon: section.icon,
    itemId: item.id,
    title: item.title,
    type,
    date,
    time,
    fixed,
    fields: item.fields,
    notes: item.notes,
  };
  if (item.geo) event.geo = item.geo;
  if (item.reminder) event.reminderMinutes = item.reminder.minutesBefore;
  return event;
}

/** Tutti gli eventi datati del viaggio (non ordinati). */
export function collectAgendaEvents(trip: Trip, locale: Locale = 'it'): AgendaEvent[] {
  const events: AgendaEvent[] = [];
  for (const section of trip.sections) {
    if (section.type === 'inventory') continue;
    for (const item of section.items) {
      const f = item.fields;
      switch (section.type) {
        case 'flights': {
          if (isValidISODate(f.date)) {
            events.push(makeEvent(trip, section, item, 'flight', f.date, parseTimeField(f.departureTime), true, locale));
            const arrival = parseTimeField(f.arrivalTime);
            if (arrival) events.push(makeEvent(trip, section, item, 'flightArrival', f.date, arrival, true, locale));
          }
          break;
        }
        case 'lodging': {
          if (isValidISODate(f.checkIn)) events.push(makeEvent(trip, section, item, 'checkIn', f.checkIn, null, true, locale));
          if (isValidISODate(f.checkOut)) events.push(makeEvent(trip, section, item, 'checkOut', f.checkOut, null, true, locale));
          break;
        }
        case 'transport': {
          if (isValidISODate(f.date)) events.push(makeEvent(trip, section, item, 'transport', f.date, parseTimeField(f.time), true, locale));
          break;
        }
        case 'tickets': {
          if (isValidISODate(f.date)) events.push(makeEvent(trip, section, item, 'booking', f.date, parseTimeField(f.time), true, locale));
          break;
        }
        default: {
          // Cibo, note, sezioni personalizzate: compaiono nella timeline solo se hanno una data (flessibili).
          if (isValidISODate(f.date)) events.push(makeEvent(trip, section, item, 'flexible', f.date, parseTimeField(f.time), false, locale));
        }
      }
    }
  }
  return events;
}

/** Ordina gli eventi: per data, senza orario prima, poi per ora, poi impegni fissi prima. */
export function sortAgendaEvents(events: AgendaEvent[]): AgendaEvent[] {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const ta = timeToMinutes(a.time);
    const tb = timeToMinutes(b.time);
    if (ta === null && tb !== null) return -1;
    if (ta !== null && tb === null) return 1;
    if (ta !== null && tb !== null && ta !== tb) return ta - tb;
    if (a.fixed !== b.fixed) return a.fixed ? -1 : 1;
    return a.title.localeCompare(b.title, 'it');
  });
}

export function groupEventsByDate(events: AgendaEvent[]): Record<string, AgendaEvent[]> {
  const out: Record<string, AgendaEvent[]> = {};
  for (const event of sortAgendaEvents(events)) {
    (out[event.date] ??= []).push(event);
  }
  return out;
}

/** Elenco dei giorni del viaggio (start..end, max 90) più eventuali date di eventi fuori intervallo. */
export function tripDateList(trip: Pick<Trip, 'startDate' | 'endDate'>, events: AgendaEvent[] = []): string[] {
  const dates = new Set<string>();
  if (isValidISODate(trip.startDate)) {
    const end = isValidISODate(trip.endDate) && trip.endDate >= trip.startDate ? trip.endDate : trip.startDate;
    let cursor = trip.startDate;
    let guard = 0;
    while (cursor <= end && guard < 90) {
      dates.add(cursor);
      cursor = addDaysISO(cursor, 1);
      guard += 1;
    }
  }
  for (const event of events) dates.add(event.date);
  return [...dates].sort();
}

/** Momento di inizio di un evento; gli eventi senza orario sono considerati alle 09:00. */
export function eventStartDate(event: Pick<AgendaEvent, 'date' | 'time'>): Date | null {
  if (!isValidISODate(event.date)) return null;
  const [y, m, d] = event.date.split('-').map((part) => Number.parseInt(part, 10));
  const minutes = timeToMinutes(event.time) ?? 9 * 60;
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60, 0, 0);
}

/** Primo evento (fisso o flessibile) che non è ancora terminato rispetto a `now`. */
export function nextAgendaEvent(events: AgendaEvent[], now: Date = new Date()): { event: AgendaEvent; startsAt: Date; minutesUntil: number } | null {
  const candidates = sortAgendaEvents(events)
    .map((event) => ({ event, startsAt: eventStartDate(event) }))
    .filter((entry): entry is { event: AgendaEvent; startsAt: Date } => entry.startsAt !== null)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (const candidate of candidates) {
    // Un evento è considerato "in corso" per 90 minuti dal suo inizio.
    if (candidate.startsAt.getTime() + 90 * 60_000 >= now.getTime()) {
      return {
        event: candidate.event,
        startsAt: candidate.startsAt,
        minutesUntil: Math.round((candidate.startsAt.getTime() - now.getTime()) / 60_000),
      };
    }
  }
  return null;
}

/** Titolo leggibile del tipo evento (per badge nella timeline). */
export function agendaTypeLabel(type: AgendaEventType, locale: Locale = 'it'): string {
  const labels: Record<AgendaEventType, { it: string; en: string }> = {
    flight: { it: 'Volo', en: 'Flight' },
    flightArrival: { it: 'Arrivo', en: 'Arrival' },
    checkIn: { it: 'Check-in', en: 'Check-in' },
    checkOut: { it: 'Check-out', en: 'Check-out' },
    transport: { it: 'Spostamento', en: 'Transport' },
    booking: { it: 'Prenotazione', en: 'Booking' },
    flexible: { it: 'Flessibile', en: 'Flexible' },
  };
  return locale === 'en' ? labels[type].en : labels[type].it;
}
