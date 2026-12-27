import { addDaysISO } from './dates';
import type { Locale } from './locale';
import { collectAgendaEvents, eventStartDate, sortAgendaEvents, type AgendaEvent } from './timeline';
import type { Trip } from './types';

/**
 * Export calendario iCalendar (.ics): voli, check-in/out, spostamenti e prenotazioni.
 * Gli orari sono salvati come "floating local time" (ora locale della destinazione),
 * così i calendari li mostrano correttamente nel fuso del luogo.
 */

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function icsDate(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function icsDateTime(date: Date): string {
  return `${icsDate(date)}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function icsUtc(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function eventLocation(event: AgendaEvent): string {
  const f = event.fields;
  return event.geo?.label || f.address || [f.place, f.venue].filter(Boolean).join(', ') || f.from || '';
}

function eventDescription(event: AgendaEvent): string {
  const lines: string[] = [];
  if (event.notes) lines.push(event.notes);
  for (const [key, value] of Object.entries(event.fields)) {
    if (['date', 'time', 'departureTime', 'arrivalTime', 'checkIn', 'checkOut', 'address', 'place'].includes(key)) continue;
    if (value) lines.push(`${key}: ${value}`);
  }
  return lines.join('\n').slice(0, 1500);
}

/** Costruisce il contenuto di un file .ics con gli impegni fissi del viaggio. */
export function buildTripIcs(trip: Trip, locale: Locale = 'it', now: Date = new Date()): string {
  const events = sortAgendaEvents(collectAgendaEvents(trip, locale)).filter((event) => event.fixed);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bussola//Travel Planner//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(trip.name)}`,
  ];
  for (const event of events) {
    const start = eventStartDate(event);
    if (!start) continue;
    const allDay = event.time === null;
    const end = allDay ? null : new Date(start.getTime() + 60 * 60_000);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(event.key)}@bussola`);
    lines.push(`DTSTAMP:${icsUtc(now)}`);
    if (allDay) {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(start)}`);
      lines.push(`DTEND;VALUE=DATE:${addDaysISO(event.date, 1).replace(/-/g, '')}`);
    } else {
      lines.push(`DTSTART:${icsDateTime(start)}`);
      lines.push(`DTEND:${icsDateTime(end!)}`);
    }
    const prefix = event.type === 'checkIn' ? `Check-in · ` : event.type === 'checkOut' ? `Check-out · ` : event.type === 'flightArrival' ? `Arrivo · ` : '';
    lines.push(`SUMMARY:${escapeIcsText(prefix + event.title)}`);
    const location = eventLocation(event);
    if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
    const description = eventDescription(event);
    if (description) lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    // Promemoria nel calendario 30 minuti prima per gli eventi con orario.
    if (!allDay) {
      lines.push('BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcsText(event.title)}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/** Nome file suggerito per l'export calendario. */
export function icsFileName(tripName: string): string {
  const slug = tripName
    .normalize('NFKD')
    .replace(/[^\w\s-]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return `${slug || 'viaggio'}-bussola.ics`;
}
