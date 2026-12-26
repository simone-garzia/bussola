import assert from 'node:assert/strict';
import test from 'node:test';

import { addDaysISO } from './dates';
import { buildDemoTrip } from './demo';
import { sanitizeTrip, sanitizeTrips } from './sanitize';
import { fieldLabel, getTemplate, isDefaultSectionTitle, sectionDisplayTitle } from './templates';
import { sectionProgress, sortTrips, tripStats, createTrip, matchesQuery } from './trips';

test('buildDemoTrip è coerente e sempre in programma', () => {
  const now = new Date(2026, 7, 12, 12, 0, 0);
  const trip = buildDemoTrip(now);
  assert.equal(trip.name, 'Parigi in 5 giorni');
  assert.equal(trip.startDate, '2026-09-02');
  assert.equal(trip.endDate, '2026-09-06');
  assert.deepEqual(
    trip.sections.map((s) => s.type),
    ['flights', 'lodging', 'transport', 'food', 'tickets', 'inventory', 'notes'],
  );

  const stats = tripStats(trip);
  assert.equal(stats.sectionCount, 7);
  assert.equal(stats.hasChecklist, true);
  assert.equal(stats.checklistTotal, 10);
  assert.equal(stats.checklistDone, 2);
  assert.ok(stats.itemCount >= 20);
  assert.ok(stats.attachmentCount >= 3);

  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  assert.deepEqual(sectionProgress(inventory), { done: 2, total: 10 });

  const flights = trip.sections.find((s) => s.type === 'flights')!;
  assert.equal(flights.items[0].fields.date, trip.startDate);
  assert.equal(flights.items[1].fields.date, trip.endDate);

  // I link demo sono normalizzati e sicuri.
  for (const section of trip.sections) {
    for (const item of section.items) {
      for (const att of item.attachments) {
        assert.equal(att.kind, 'link');
        assert.match(att.uri, /^https:\/\/example\.com\//);
      }
    }
  }
});

test('il viaggio demo sopravvive a un giro di JSON + sanitizeTrip', () => {
  const trip = buildDemoTrip(new Date(2026, 7, 12));
  const roundTrip = sanitizeTrip(JSON.parse(JSON.stringify(trip)));
  assert.deepEqual(roundTrip, trip);

  // Dati parziali o sporchi vengono normalizzati.
  const dirty = sanitizeTrip({
    id: 'x',
    name: '  Kyoto  ',
    color: 'inesistente',
    emoji: '',
    startDate: '2026-10-10',
    endDate: '2026-10-01',
    sections: [
      { id: 's1', type: 'inventory', title: '', items: [{ title: 'Yukata', done: true }, { title: '' }, 'rotta'] },
      { id: 's1', type: 'sconosciuto', items: 'non-array' },
      null,
    ],
  });
  assert.ok(dirty);
  assert.equal(dirty.name, 'Kyoto');
  assert.equal(dirty.color, 'teal');
  assert.equal(dirty.emoji, '🌍');
  assert.equal(dirty.endDate, '2026-10-10');
  assert.equal(dirty.sections.length, 2);
  assert.equal(dirty.sections[0].title, 'Inventario');
  assert.equal(dirty.sections[0].items.length, 1);
  assert.notEqual(dirty.sections[0].id, dirty.sections[1].id);
  assert.equal(sanitizeTrip({ name: '   ' }), null);
  assert.deepEqual(sanitizeTrips('niente'), []);
});

test('createTrip applica i default e ordina le sezioni', () => {
  const trip = createTrip({ name: 'Test', sectionTypes: ['inventory', 'flights', 'flights'] }, { now: '2026-01-01T00:00:00.000Z' });
  assert.deepEqual(
    trip.sections.map((s) => s.type),
    ['flights', 'inventory'],
  );
  assert.equal(trip.color, 'teal');
  assert.equal(trip.startDate, null);
});

test('sortTrips mette in corso, in programma, bozze e conclusi nell’ordine giusto', () => {
  const now = '2026-08-12';
  const mk = (id: string, start: string | null, end: string | null, updatedAt = '2026-01-01T00:00:00.000Z') => {
    const t = createTrip({ name: id, startDate: start, endDate: end, sectionTypes: [] }, { id, now: updatedAt });
    return t;
  };
  const trips = [
    mk('past-old', '2026-01-01', '2026-01-05'),
    mk('upcoming-far', addDaysISO(now, 40), addDaysISO(now, 45)),
    mk('draft-old', null, null, '2026-02-01T00:00:00.000Z'),
    mk('ongoing', addDaysISO(now, -1), addDaysISO(now, 3)),
    mk('upcoming-near', addDaysISO(now, 5), addDaysISO(now, 8)),
    mk('draft-new', null, null, '2026-03-01T00:00:00.000Z'),
    mk('past-recent', '2026-08-01', '2026-08-05'),
  ];
  const sorted = sortTrips(trips, now).map((t) => t.id);
  assert.deepEqual(sorted, [
    'ongoing',
    'upcoming-near',
    'upcoming-far',
    'draft-new',
    'draft-old',
    'past-recent',
    'past-old',
  ]);
});

test('i titoli standard seguono la lingua, le rinomine e i template si localizzano', () => {
  const trip = createTrip({ name: 'Test', sectionTypes: ['flights', 'notes'] }, { now: '2026-01-01T00:00:00.000Z' });
  const flights = trip.sections.find((s) => s.type === 'flights')!;
  assert.equal(flights.title, 'Voli');
  assert.equal(flights.titleIsCustom, false);
  assert.equal(sectionDisplayTitle(flights, 'it'), 'Voli');
  assert.equal(sectionDisplayTitle(flights, 'en'), 'Flights');
  // una sezione rinominata mantiene il titolo scelto dall'utente in qualsiasi lingua
  const renamed = { ...flights, title: 'Voli e treni', titleIsCustom: true };
  assert.equal(sectionDisplayTitle(renamed, 'en'), 'Voli e treni');
  // titolo predefinito inglese su sezione standard → segue la lingua
  assert.equal(sectionDisplayTitle({ ...flights, title: 'Flights', titleIsCustom: false }, 'it'), 'Voli');
  assert.equal(isDefaultSectionTitle('flights', 'Flights'), true);
  assert.equal(isDefaultSectionTitle('flights', 'Flight'), false);

  // migrazione dei dati salvati prima del flag titleIsCustom
  const legacy = sanitizeTrip({
    name: 'Legacy',
    sections: [
      { id: 's1', type: 'food', title: 'Cibo locale', items: [] },
      { id: 's2', type: 'food', title: 'Cibo', items: [] },
      { id: 's3', type: 'notes', title: 'Notes', items: [] },
      { id: 's4', type: 'custom', title: 'Regali', items: [] },
    ],
  })!;
  assert.equal(legacy.sections[0].titleIsCustom, true);
  assert.equal(legacy.sections[0].title, 'Cibo locale');
  assert.equal(legacy.sections[1].titleIsCustom, false);
  assert.equal(legacy.sections[2].titleIsCustom, false);
  assert.equal(legacy.sections[3].titleIsCustom, true);
  assert.equal(sectionDisplayTitle(legacy.sections[0], 'en'), 'Cibo locale');
  assert.equal(sectionDisplayTitle(legacy.sections[1], 'en'), 'Food');

  assert.equal(getTemplate('flights', 'en').fields.find((f) => f.key === 'from')!.label, 'From');
  assert.equal(fieldLabel('flights', 'myCustomField', 'en'), 'My Custom Field');
  assert.equal(getTemplate('food', 'en').title, 'Food');
});

test('il viaggio demo esiste anche in inglese', () => {
  const en = buildDemoTrip(new Date(2026, 7, 12), 'en');
  assert.equal(en.id, 'trip_demo_parigi');
  assert.equal(en.name, 'Paris in 5 days');
  // il titolo persistito resta canonico; la visualizzazione è localizzata
  assert.equal(en.sections[0].title, 'Voli');
  assert.equal(sectionDisplayTitle(en.sections[0], 'en'), 'Flights');
  assert.equal(en.sections.find((s) => s.type === 'inventory')!.items[0].title, 'Passport');
  const stats = tripStats(en);
  assert.equal(stats.checklistTotal, 10);
  assert.equal(stats.checklistDone, 2);
  assert.equal(matchesQuery(en, 'flights', 'en'), true);
  assert.equal(matchesQuery(en, 'louvre', 'en'), true);
  assert.equal(matchesQuery(en, 'voli', 'en'), true);
  // il round-trip di sanitizzazione preserva il viaggio inglese
  assert.deepEqual(sanitizeTrip(JSON.parse(JSON.stringify(en))), en);
});

test('matchesQuery cerca in nome, destinazione, elementi e campi', () => {
  const trip = buildDemoTrip(new Date(2026, 7, 12));
  assert.equal(matchesQuery(trip, 'parigi'), true);
  assert.equal(matchesQuery(trip, 'louvre biglietto'), true);
  assert.equal(matchesQuery(trip, 'passaporto'), true);
  assert.equal(matchesQuery(trip, 'tokyo'), false);
  assert.equal(matchesQuery(trip, ''), true);
});
