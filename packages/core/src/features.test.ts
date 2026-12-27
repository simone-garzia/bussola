import assert from 'node:assert/strict';
import test from 'node:test';

import { buildDemoTrip } from './demo';
import {
  appleMapsDirectionsUrl,
  estimateRoute,
  findTripBase,
  formatDistance,
  formatDuration,
  formatRouteEstimate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  haversineMeters,
} from './geo';
import { applyOperations } from './operations';
import { PACKING_CATALOG_SIZE, suggestPackingItems } from './packing';
import { computeReminderDate, createReminder, formatReminderOffset, parseEventDateTime } from './reminders';
import { sanitizeGeo, sanitizeItem, sanitizeReminder, sanitizeTrip } from './sanitize';
import { getTemplate, isDefaultSectionTitle } from './templates';
import { createTrip } from './trips';

const LOUVRE = { lat: 48.8606, lng: 2.3376 };
const EIFFEL = { lat: 48.8584, lng: 2.2945 };

test('geo: distanza in linea d’aria, stime e formattazione', () => {
  const air = haversineMeters(LOUVRE, EIFFEL);
  assert.ok(air > 3000 && air < 3400, `distanza inattesa: ${air}`);
  assert.equal(haversineMeters(LOUVRE, LOUVRE), 0);

  const walk = estimateRoute(LOUVRE, EIFFEL, 'walking');
  assert.equal(walk.estimated, true);
  assert.ok(walk.distanceMeters > air);
  assert.ok(walk.durationSeconds > 30 * 60 && walk.durationSeconds < 70 * 60);

  assert.equal(formatDistance(850, 'it'), '850 m');
  assert.equal(formatDistance(1830, 'it'), '1,8 km');
  assert.equal(formatDistance(1830, 'en'), '1.8 km');
  assert.equal(formatDistance(12300, 'it'), '12 km');
  assert.equal(formatDuration(22 * 60, 'it'), '22 min');
  assert.equal(formatDuration(65 * 60, 'it'), '1 h 05 min');
  assert.equal(formatDuration(65 * 60, 'en'), '1 h 5 min');

  // Etichetta compatta: distanza + tempo entro 30 km, solo distanza per tratte lunghe.
  assert.equal(formatRouteEstimate(walk, 'walking', 'it'), `~ ${formatDistance(walk.distanceMeters, 'it')} · ${formatDuration(walk.durationSeconds, 'it')} a piedi`);
  const long = estimateRoute({ lat: 48.8566, lng: 2.3522 }, { lat: 45.4642, lng: 9.19 }, 'walking');
  assert.ok(long.distanceMeters > 500000);
  assert.equal(formatRouteEstimate(long, 'walking', 'it'), `~ ${formatDistance(long.distanceMeters, 'it')}`);

  // Base del viaggio: primo alloggio geolocalizzato, altrimenti primo elemento con luogo.
  const demo = buildDemoTrip(new Date(2026, 7, 12));
  const base = findTripBase(demo);
  assert.ok(base && Math.abs(base.lat - 48.8847) < 0.001);
  const withoutLodgingGeo = buildDemoTrip(new Date(2026, 7, 12));
  for (const item of withoutLodgingGeo.sections.find((s) => s.type === 'lodging')!.items) delete item.geo;
  const fallbackBase = findTripBase(withoutLodgingGeo);
  assert.ok(fallbackBase && Math.abs(fallbackBase.lat - 48.8867) < 0.001);
});

test('geo: link universali Google Maps e Apple Maps', () => {
  const url = googleMapsDirectionsUrl(LOUVRE, EIFFEL, 'walking');
  assert.ok(url.startsWith('https://www.google.com/maps/dir/?api=1&'));
  assert.ok(url.includes('origin=48.860600,2.337600'));
  assert.ok(url.includes('destination=48.858400,2.294500'));
  assert.ok(url.includes('travelmode=walking'));
  const noOrigin = googleMapsDirectionsUrl(null, EIFFEL, 'transit');
  assert.ok(!noOrigin.includes('origin='));
  assert.ok(noOrigin.includes('travelmode=transit'));
  assert.ok(googleMapsPlaceUrl(EIFFEL, 'Torre Eiffel').includes('Torre%20Eiffel'));
  const apple = appleMapsDirectionsUrl(LOUVRE, EIFFEL, 'driving');
  assert.ok(apple.startsWith('https://maps.apple.com/?'));
  assert.ok(apple.includes('dirflg=d'));
});

test('sanitize: geo, promemoria e catalogId vengono validati', () => {
  assert.deepEqual(sanitizeGeo({ lat: '48.86', lng: 2.33, label: '  Louvre  ', source: 'search' }), {
    lat: 48.86,
    lng: 2.33,
    label: 'Louvre',
    source: 'search',
  });
  assert.equal(sanitizeGeo({ lat: 200, lng: 2 }), undefined);
  assert.equal(sanitizeGeo({ lat: 10, lng: 400 }), undefined);
  assert.equal(sanitizeGeo('non un luogo'), undefined);

  assert.deepEqual(sanitizeReminder({ minutesBefore: 1440 }), { minutesBefore: 1440 });
  assert.deepEqual(sanitizeReminder({ minutesBefore: 1.4 }), { minutesBefore: 1 });
  assert.equal(sanitizeReminder({ minutesBefore: 0 }), undefined);
  assert.equal(sanitizeReminder({ minutesBefore: 999999 }), undefined);
  assert.equal(sanitizeReminder(null), undefined);

  const item = sanitizeItem({
    title: 'Louvre',
    fields: { date: '2027-01-10' },
    geo: { lat: 48.8606, lng: 2.3376, label: 'Louvre' },
    reminder: { minutesBefore: 1440 },
    catalogId: 'passport',
  })!;
  assert.equal(item.geo?.lat, 48.8606);
  assert.deepEqual(item.reminder, { minutesBefore: 1440 });
  assert.equal(item.catalogId, 'passport');

  const dirty = sanitizeItem({ title: 'X', geo: { lat: 'x' }, reminder: { minutesBefore: -5 } })!;
  assert.equal(dirty.geo, undefined);
  assert.equal(dirty.reminder, undefined);
});

test('operazioni: geo e promemoria si impostano e si rimuovono con null', () => {
  const trip = createTrip({ name: 'Test', destination: 'Parigi', sectionTypes: ['tickets'] }, { id: 't1', now: '2026-12-27T00:00:00.000Z' });
  const sectionId = trip.sections[0].id;
  const added = applyOperations(
    trip,
    [
      {
        op: 'addItem',
        sectionId,
        item: {
          id: 'b1',
          title: 'Louvre',
          fields: { date: '2027-01-10', time: '09:30' },
          geo: { lat: 48.8606, lng: 2.3376, label: 'Louvre' },
          reminder: { minutesBefore: 1440 },
        },
      },
    ],
    '2026-12-27T00:00:00.000Z',
  );
  assert.equal(added.applied.length, 1);
  const withItem = added.trip.sections[0].items[0];
  assert.equal(withItem.geo?.lat, 48.8606);
  assert.deepEqual(withItem.reminder, { minutesBefore: 1440 });

  const updated = applyOperations(
    added.trip,
    [
      { op: 'updateItem', sectionId, itemId: 'b1', patch: { geo: { lat: 48.8584, lng: 2.2945 }, reminder: { minutesBefore: 60 } } },
      { op: 'updateItem', sectionId, itemId: 'b1', patch: { geo: null } },
    ],
    '2026-12-27T00:01:00.000Z',
  );
  const after = updated.trip.sections[0].items[0];
  assert.equal(after.geo, undefined);
  assert.deepEqual(after.reminder, { minutesBefore: 60 });

  const cleared = applyOperations(
    updated.trip,
    [{ op: 'updateItem', sectionId, itemId: 'b1', patch: { reminder: null } }],
    '2026-12-27T00:02:00.000Z',
  );
  assert.equal(cleared.trip.sections[0].items[0].reminder, undefined);
});

test('promemoria: calcolo della data di attivazione', () => {
  const event = parseEventDateTime({ date: '2027-01-10', time: '09:30' });
  assert.ok(event);
  assert.equal(event!.getFullYear(), 2027);
  assert.equal(event!.getMonth(), 0);
  assert.equal(event!.getDate(), 10);
  assert.equal(event!.getHours(), 9);
  assert.equal(event!.getMinutes(), 30);
  // Senza orario: default 09:00
  assert.equal(parseEventDateTime({ date: '2027-01-10' })!.getHours(), 9);
  assert.equal(parseEventDateTime({ date: '10/01/2027', time: '09:30' }), null);
  assert.equal(parseEventDateTime({ date: '2027-02-30', time: '09:30' }), null);

  const trigger = computeReminderDate({ fields: { date: '2027-01-10', time: '09:30' }, reminder: { minutesBefore: 1440 } });
  assert.ok(trigger);
  assert.equal(trigger!.getDate(), 9);
  assert.equal(trigger!.getHours(), 9);
  assert.equal(trigger!.getMinutes(), 30);

  assert.equal(computeReminderDate({ fields: { date: '2027-01-10', time: '09:30' } }), null);
  assert.equal(computeReminderDate({ fields: { time: '09:30' }, reminder: { minutesBefore: 60 } }), null);

  assert.equal(formatReminderOffset(1440, 'it'), '1 giorno prima');
  assert.equal(formatReminderOffset(1440, 'en'), '1 day before');
  assert.equal(formatReminderOffset(180, 'it'), '3 ore prima');
  assert.equal(formatReminderOffset(45, 'en'), '45 minutes before');
  assert.equal(formatReminderOffset(2880, 'it'), '2 giorni prima');
  assert.deepEqual(createReminder(90), { minutesBefore: 90 });
  assert.equal(createReminder(0), null);
});

test('tab Prenotazioni e visite: titolo localizzato e migrazione dal vecchio «Biglietti»', () => {
  assert.equal(getTemplate('tickets', 'it').title, 'Prenotazioni e visite');
  assert.equal(getTemplate('tickets', 'en').title, 'Bookings & visits');
  assert.ok(getTemplate('tickets', 'it').fields.some((f) => f.key === 'address'));
  assert.equal(isDefaultSectionTitle('tickets', 'Biglietti'), true);
  assert.equal(isDefaultSectionTitle('tickets', 'Tickets'), true);
  assert.equal(isDefaultSectionTitle('tickets', 'Prenotazioni e visite'), true);
  assert.equal(isDefaultSectionTitle('tickets', 'Le mie visite'), false);

  // Vecchia sezione salvata senza flag: il titolo storico diventa quello nuovo, non una rinomina.
  const migrated = sanitizeTrip({
    id: 't',
    name: 'Viaggio',
    sections: [{ id: 's', type: 'tickets', title: 'Biglietti', items: [{ title: 'Louvre', fields: { date: '2027-01-10' } }] }],
  })!;
  assert.equal(migrated.sections[0].title, 'Prenotazioni e visite');
  assert.equal(migrated.sections[0].titleIsCustom, false);

  // Una rinomina personalizzata resta invece dell'utente.
  const custom = sanitizeTrip({
    id: 't',
    name: 'Viaggio',
    sections: [{ id: 's', type: 'tickets', title: 'Musei', items: [] }],
  })!;
  assert.equal(custom.sections[0].title, 'Musei');
  assert.equal(custom.sections[0].titleIsCustom, true);
});

test('inventario: catalogo predefinito e suggerimenti per stagione e destinazione', () => {
  assert.ok(PACKING_CATALOG_SIZE >= 60);

  const estateMare = createTrip({
    name: 'Mare',
    destination: 'Santorini, Grecia',
    startDate: '2027-07-10',
    endDate: '2027-07-17',
    sectionTypes: [],
  });
  const est = suggestPackingItems(estateMare, 'it', new Date(2026, 11, 27));
  const ids = new Set(est.map((s) => s.catalogId));
  assert.ok(ids.has('swimsuit'));
  assert.ok(ids.has('sunscreen'));
  assert.ok(ids.has('beach_towel'));
  assert.ok(!ids.has('warm_coat'));
  assert.ok(!ids.has('ski_gear'));
  const underwear = est.find((s) => s.catalogId === 'underwear')!;
  assert.equal(underwear.qty, '7'); // 8 giorni → tetto a 7
  assert.equal(underwear.category, 'Abbigliamento');
  const passport = est.find((s) => s.catalogId === 'passport')!;
  assert.equal(passport.title, 'Passaporto o carta d’identità');

  const invernoMontagna = createTrip({
    name: 'Sci',
    destination: 'Cortina d’Ampezzo',
    startDate: '2027-01-15',
    endDate: '2027-01-18',
    sectionTypes: [],
  });
  const winter = suggestPackingItems(invernoMontagna, 'en', new Date(2026, 11, 27));
  const winterIds = new Set(winter.map((s) => s.catalogId));
  assert.ok(winterIds.has('warm_coat'));
  assert.ok(winterIds.has('gloves'));
  assert.ok(winterIds.has('ski_gear'));
  assert.ok(!winterIds.has('swimsuit'));
  assert.equal(winter.find((s) => s.catalogId === 'passport')!.title, 'Passport or ID card');
  assert.equal(winter.find((s) => s.catalogId === 'underwear')!.qty, '4');
});

test('viaggio demo: prenotazioni geolocalizzate con promemoria', () => {
  const trip = buildDemoTrip(new Date(2026, 7, 12));
  const bookings = trip.sections.find((s) => s.type === 'tickets')!;
  assert.equal(bookings.items.length, 3);
  for (const item of bookings.items) {
    assert.ok(item.geo, `${item.title} senza coordinate`);
    assert.ok(item.reminder, `${item.title} senza promemoria`);
  }
  assert.ok(bookings.items[0].geo!.lat > 48 && bookings.items[0].geo!.lng > 2);
  // Il round-trip JSON conserva geo e promemoria.
  const round = sanitizeTrip(JSON.parse(JSON.stringify(trip)))!;
  assert.deepEqual(round.sections.find((s) => s.type === 'tickets'), bookings);
});
