import assert from 'node:assert/strict';
import test from 'node:test';

import { budgetSummary, formatMoney, parsePriceAmount, spentPerPerson } from './budget';
import { buildTripIcs, escapeIcsText, icsFileName } from './calendar';
import { buildDemoTrip } from './demo';
import { googleMapsRouteUrl } from './geo';
import { suggestPackingItems, weatherPackingExtras } from './packing';
import { collectSmartReminders, computeReminderDate, parseEventDateTime } from './reminders';
import { sanitizeTrip } from './sanitize';
import {
  collectAgendaEvents,
  eventStartDate,
  groupEventsByDate,
  nextAgendaEvent,
  parseTimeField,
  sortAgendaEvents,
  tripDateList,
} from './timeline';
import { createItem, createTrip } from './trips';
import { weatherInfo } from './weather';

const NOW = new Date(2026, 7, 12, 12, 0, 0);

test('timeline: eventi del viaggio demo, ordinamento e «prossimo evento»', () => {
  const trip = buildDemoTrip(NOW);
  const events = collectAgendaEvents(trip, 'it');
  const types = new Set(events.map((e) => e.type));
  for (const type of ['flight', 'flightArrival', 'checkIn', 'checkOut', 'transport', 'booking']) {
    assert.ok(types.has(type as never), `manca il tipo ${type}`);
  }
  assert.equal(parseTimeField('8:05'), '08:05');
  assert.equal(parseTimeField('9.30'), '09:30');
  assert.equal(parseTimeField('25:00'), null);

  const sorted = sortAgendaEvents(events);
  assert.equal(sorted[0].date, trip.startDate);

  const days = groupEventsByDate(events);
  const firstDay = days[trip.startDate!];
  assert.ok(firstDay.length >= 4);
  // Senza orario prima (check-in), poi gli orari in ordine (volo 08:15, arrivo 10:25, treno 11:10, metro 11:55).
  assert.equal(firstDay[0].type, 'checkIn');
  const times = firstDay.filter((e) => e.time).map((e) => e.time);
  assert.deepEqual(times.slice(0, 4), ['08:15', '10:25', '11:10', '11:55']);

  const dates = tripDateList(trip, events);
  assert.equal(dates.length, 5);
  assert.equal(dates[0], trip.startDate);
  assert.equal(dates[4], trip.endDate);

  // Il giorno della partenza alle 07:00 il prossimo evento è il volo delle 08:15.
  const start = trip.startDate!;
  const [y, m, d] = start.split('-').map(Number);
  const next = nextAgendaEvent(events, new Date(y, m - 1, d, 7, 0));
  assert.ok(next);
  assert.equal(next!.event.type, 'flight');
  assert.equal(next!.event.time, '08:15');
  assert.equal(next!.minutesUntil, 75);

  // Dopo l'ultimo evento non c'è più nulla.
  assert.equal(nextAgendaEvent(events, new Date(2030, 0, 1)), null);
  const startOfFlight = eventStartDate({ date: start, time: '08:15' });
  assert.equal(startOfFlight!.getHours(), 8);
  assert.equal(startOfFlight!.getMinutes(), 15);
});

test('timeline: elementi flessibili con data e cambio orario', () => {
  const base = createTrip({ name: 'Test', destination: 'Roma', startDate: '2027-05-01', endDate: '2027-05-02', sectionTypes: ['food', 'custom'] }, { now: '2026-12-27T00:00:00.000Z' });
  const food = base.sections.find((s) => s.type === 'food')!;
  food.items.push(createItem({ title: 'Cena da Mario', fields: { date: '2027-05-01', time: '20:30', kind: 'Locale' } }, '2026-12-27T00:00:00.000Z'));
  const custom = base.sections.find((s) => s.type === 'custom')!;
  custom.items.push(createItem({ title: 'Gita a Tivoli', fields: { date: '2027-05-02' } }, '2026-12-27T00:00:00.000Z'));
  const events = collectAgendaEvents(base, 'it');
  assert.equal(events.length, 2);
  assert.ok(events.every((e) => e.type === 'flexible' && e.fixed === false));
  const byDate = groupEventsByDate(events);
  assert.equal(byDate['2027-05-01'][0].time, '20:30');
  assert.equal(byDate['2027-05-02'][0].time, null);
  assert.equal(tripDateList(base, events).length, 2);
});

test('promemoria estesi: check-in alloggi e partenza voli', () => {
  assert.equal(parseEventDateTime({ checkIn: '2027-03-01' })!.getHours(), 9);
  const flight = parseEventDateTime({ date: '2027-01-10', departureTime: '08:15' })!;
  assert.equal(flight.getHours(), 8);
  assert.equal(flight.getMinutes(), 15);
  assert.equal(parseEventDateTime({ checkOut: '2027-03-05' }), null);
  const trigger = computeReminderDate({ fields: { date: '2027-01-10', departureTime: '08:15' }, reminder: { minutesBefore: 180 } });
  assert.equal(trigger!.getHours(), 5);
  assert.equal(trigger!.getMinutes(), 15);
});

test('budget: importi, riepilogo per categoria, per persona e formattazione', () => {
  assert.equal(parsePriceAmount('148 €'), 148);
  assert.equal(parsePriceAmount('11,80 €'), 11.8);
  assert.equal(parsePriceAmount('€22'), 22);
  assert.equal(parsePriceAmount('1.200,50 €'), 1200.5);
  assert.equal(parsePriceAmount('1,200.50'), 1200.5);
  assert.equal(parsePriceAmount('22–28 €'), 22);
  assert.equal(parsePriceAmount('gratis'), null);
  assert.equal(parsePriceAmount(''), null);

  const trip = buildDemoTrip(NOW);
  trip.travelers = 2;
  trip.expenses = [
    { id: 'e1', title: 'Cena', amount: 60, category: 'food', createdAt: '2026-12-27T00:00:00.000Z' },
    { id: 'e2', title: 'Metro', amount: 15.5, category: 'transport', date: '2026-09-02', createdAt: '2026-12-27T00:00:00.000Z' },
  ];
  const budget = budgetSummary(trip);
  // Demo: voli 148 + 162 = 310; hotel 640; 2 spostamenti (11,80 + 2,50) = 14,3; cibo 4 + 22 + 5 = 31; biglietti 22 + 29,50 + 18 = 69,5.
  assert.equal(budget.plannedTotal, 1064.8);
  assert.equal(budget.spentTotal, 75.5);
  assert.equal(budget.remaining, 989.3);
  assert.equal(budget.travelers, 2);
  assert.equal(spentPerPerson(budget), 37.75);
  const by = new Map(budget.byCategory.map((c) => [c.category, c]));
  assert.equal(by.get('flights')!.planned, 310);
  assert.equal(by.get('lodging')!.planned, 640);
  assert.equal(by.get('food')!.planned, 31);
  assert.equal(by.get('food')!.spent, 60);
  assert.equal(by.get('transport')!.spent, 15.5);
  assert.equal(by.get('activities')!.planned, 69.5);

  assert.equal(formatMoney(1234.5, 'it'), '1.234,50 €');
  assert.equal(formatMoney(1234.5, 'en'), '€1,234.50');
  assert.equal(formatMoney(-5, 'it'), '-5,00 €');
});

test('calendario .ics: eventi fissi, escaping e nome file', () => {
  const trip = buildDemoTrip(NOW);
  const ics = buildTripIcs(trip, 'it', NOW);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  const eventsCount = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
  // 2 voli + 2 arrivi + check-in + check-out + 2 spostamenti + 3 prenotazioni = 11
  assert.equal(eventsCount, 11);
  assert.ok(ics.includes('SUMMARY:Volo andata Roma → Parigi'));
  assert.ok(ics.includes('LOCATION:18 rue des Abbesses'))
  assert.ok(ics.includes('DTSTART;VALUE=DATE:'));
  assert.ok(ics.includes('DTSTART:'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.equal(escapeIcsText('A, B; C\nD'), 'A\\, B\\; C\\nD');
  assert.equal(icsFileName('Parigi in 5 giorni!'), 'parigi-in-5-giorni-bussola.ics');
});

test('meteo: etichette WMO IT/EN', () => {
  assert.equal(weatherInfo(0, 'it').label, 'Sereno');
  assert.equal(weatherInfo(0, 'en').label, 'Clear');
  assert.equal(weatherInfo(61, 'it').label, 'Pioggia');
  assert.equal(weatherInfo(95, 'en').label, 'Thunderstorm');
  assert.equal(weatherInfo(45, 'it').emoji, '🌫️');
});

test('viaggiatori: quantità valigia moltiplicate e dati sanificati', () => {
  const trip = createTrip({ name: 'Coppia', destination: 'Roma', startDate: '2027-05-01', endDate: '2027-05-04', travelers: 2, sectionTypes: [] }, { now: '2026-12-27T00:00:00.000Z' });
  assert.equal(trip.travelers, 2);
  const items = suggestPackingItems(trip, 'it', NOW);
  const underwear = items.find((i) => i.catalogId === 'underwear')!;
  assert.equal(underwear.qty, '8'); // 4 giorni × 2 viaggiatori
  assert.equal(items.find((i) => i.catalogId === 'passport')!.qty, '2');

  const dirty = sanitizeTrip({
    id: 't',
    name: 'Test',
    travelers: 99,
    expenses: [
      { title: 'Pranzo', amount: '18.50', category: 'food', date: '2027-05-01' },
      { title: '', amount: 10, category: 'food' },
      { title: 'Negativo', amount: -3, category: 'food' },
      { title: 'Sconosciuta', amount: 5, category: 'boh', date: 'non-data' },
    ],
    sections: [],
  })!;
  assert.equal(dirty.travelers, 20);
  assert.equal(dirty.expenses!.length, 2);
  assert.equal(dirty.expenses![0].amount, 18.5);
  assert.equal(dirty.expenses![0].category, 'food');
  assert.equal(dirty.expenses![0].date, '2027-05-01');
  assert.equal(dirty.expenses![1].category, 'other');
  assert.equal(dirty.expenses![1].date, undefined);
});

test('link Google Maps multi-tappa', () => {
  const a = { lat: 48.8606, lng: 2.3376 };
  const b = { lat: 48.8584, lng: 2.2945 };
  const c = { lat: 48.853, lng: 2.3499 };
  const url = googleMapsRouteUrl([a, b, c], 'walking')!;
  assert.ok(url.includes('origin=48.860600,2.337600'));
  assert.ok(url.includes('destination=48.853000,2.349900'));
  assert.ok(url.includes('waypoints=48.858400%2C2.294500'));
  assert.ok(url.includes('travelmode=walking'));
  assert.equal(googleMapsRouteUrl([], 'walking'), null);
  assert.ok(googleMapsRouteUrl([a], 'walking')!.startsWith('https://www.google.com/maps/search/'));
});

test('promemoria intelligenti: valigia, check-in volo, partenza e check-out', () => {
  const trip = buildDemoTrip(NOW); // parte il 12/08/2026, volo alle 08:15, check-out il 16/08
  const reminders = collectSmartReminders(trip, new Date(2026, 7, 1, 10, 0));
  const kinds = new Set(reminders.map((r) => r.kind));
  for (const kind of ['packing', 'flightCheckin', 'flightDeparture', 'checkOut'] as const) {
    assert.ok(kinds.has(kind), `manca il promemoria ${kind}`);
  }
  // Il viaggio demo va dal 2 al 6 settembre 2026.
  const packing = reminders.find((r) => r.kind === 'packing')!;
  assert.equal(packing.trigger.getMonth(), 8);
  assert.equal(packing.trigger.getDate(), 1);
  assert.equal(packing.trigger.getHours(), 18);

  const checkin = reminders.find((r) => r.kind === 'flightCheckin')!;
  assert.equal(checkin.trigger.getDate(), 1);
  assert.equal(checkin.trigger.getHours(), 8);
  assert.equal(checkin.trigger.getMinutes(), 15);

  const departure = reminders.find((r) => r.kind === 'flightDeparture')!;
  assert.equal(departure.trigger.getDate(), 2);
  assert.equal(departure.trigger.getHours(), 5);
  assert.equal(departure.trigger.getMinutes(), 15);

  const checkOut = reminders.find((r) => r.kind === 'checkOut')!;
  assert.equal(checkOut.trigger.getDate(), 6);
  assert.equal(checkOut.trigger.getHours(), 8);

  // Dopo la fine del viaggio non resta nulla da programmare.
  assert.equal(collectSmartReminders(trip, new Date(2026, 9, 1)).length, 0);
});

test('meteo: voci valigia extra per pioggia, freddo e caldo', () => {
  const rainy = weatherPackingExtras([{ tMax: 18, tMin: 10, precipitation: 80 }], 'it');
  assert.deepEqual(rainy.map((s) => s.catalogId).sort(), ['rain_jacket', 'umbrella']);
  const cold = weatherPackingExtras([{ tMax: 2, tMin: -3, precipitation: 10 }], 'en', 2);
  assert.deepEqual(cold.map((s) => s.catalogId).sort(), ['scarf', 'warm_coat']);
  assert.equal(cold[0].qty, '2');
  const hot = weatherPackingExtras([{ tMax: 33, tMin: 22, precipitation: 0 }], 'it');
  assert.deepEqual(hot.map((s) => s.catalogId), ['sunscreen']);
  assert.deepEqual(weatherPackingExtras([], 'it'), []);
  assert.deepEqual(weatherPackingExtras(null, 'it'), []);
});

test('elementi AI: flag preservato dalla sanificazione', () => {
  const trip = sanitizeTrip({
    id: 't',
    name: 'Test',
    sections: [{ id: 's', type: 'notes', title: 'Note', items: [{ id: 'i', title: 'Idea AI', ai: true }] }],
  })!;
  assert.equal(trip.sections[0].items[0].ai, true);
  const plain = sanitizeTrip({ id: 't2', name: 'Test', sections: [{ id: 's', type: 'notes', title: 'Note', items: [{ id: 'i', title: 'Nota', ai: 'sì' }] }] })!;
  assert.equal(plain.sections[0].items[0].ai, undefined);
});
