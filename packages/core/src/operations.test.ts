import assert from 'node:assert/strict';
import test from 'node:test';

import { buildDemoTrip } from './demo';
import { applyOperations, parseOperation, parseOperations } from './operations';
import { createItem, createSection, createTrip } from './trips';
import type { Operation, Trip } from './types';

function baseTrip(): Trip {
  const t = createTrip(
    {
      name: 'Lisbona',
      destination: 'Portogallo',
      startDate: '2026-09-10',
      endDate: '2026-09-15',
      sectionTypes: ['flights', 'inventory'],
    },
    { id: 'trip_test', now: '2026-09-01T10:00:00.000Z' },
  );
  t.sections[0].id = 'sec_flights';
  t.sections[1].id = 'sec_inventory';
  t.sections[0].items.push(
    createItem({ id: 'itm_flight', title: 'Volo andata', fields: { from: 'Roma', to: 'Lisbona', airline: 'TAP' } }, '2026-09-01T10:00:00.000Z'),
  );
  t.sections[1].items.push(
    createItem({ id: 'itm_passport', title: 'Passaporto', fields: { category: 'Documenti' } }, '2026-09-01T10:00:00.000Z'),
  );
  return t;
}

const NOW = '2026-09-02T09:00:00.000Z';

test('updateTrip aggiorna i dettagli e sistema le date incoerenti', () => {
  const trip = baseTrip();
  const res = applyOperations(trip, [{ op: 'updateTrip', patch: { name: 'Lisbona e Sintra', startDate: '2026-09-20' } }], NOW);
  assert.equal(res.trip.name, 'Lisbona e Sintra');
  assert.equal(res.trip.startDate, '2026-09-20');
  assert.equal(res.trip.endDate, '2026-09-20');
  assert.equal(res.trip.updatedAt, NOW);
  assert.equal(res.applied.length, 1);
  assert.equal(trip.name, 'Lisbona', 'il viaggio originale non viene mutato');

  const cleared = applyOperations(trip, [{ op: 'updateTrip', patch: { endDate: null, notes: 'Solo bagaglio a mano' } }], NOW);
  assert.equal(cleared.trip.endDate, null);
  assert.equal(cleared.trip.notes, 'Solo bagaglio a mano');
});

test('addSection e addItem creano sezione ed elementi con id generati', () => {
  const trip = baseTrip();
  const ops: Operation[] = [
    { op: 'addSection', section: { id: 'sec_food', type: 'food', title: 'Cibo', icon: '🍝' } },
    {
      op: 'addItem',
      sectionId: 'sec_food',
      item: { id: 'itm_pasteis', title: 'Pastéis de nata', fields: { place: 'Belém', price: '2 €' }, notes: 'Ancora tiepidi' },
    },
    { op: 'addItem', sectionId: 'sec_food', item: { id: 'itm_bacalhau', title: 'Baccalà', fields: {} } },
  ];
  const res = applyOperations(trip, ops, NOW);
  assert.equal(res.skipped.length, 0);
  assert.equal(res.trip.sections.length, 3);
  const food = res.trip.sections.find((s) => s.id === 'sec_food')!;
  assert.equal(food.title, 'Cibo');
  assert.equal(food.items.length, 2);
  assert.equal(food.items[0].fields.place, 'Belém');
  assert.equal(food.items[0].notes, 'Ancora tiepidi');
  assert.deepEqual(
    res.applied.map((a) => a.op),
    ['addSection', 'addItem', 'addItem'],
  );
  assert.match(res.applied[1].label, /Pastéis de nata/);
  // L'originale è intatto.
  assert.equal(trip.sections.length, 2);
});

test('addItem in inventario gestisce done; fuori dall’inventario done resta false', () => {
  const trip = baseTrip();
  const res = applyOperations(
    trip,
    [
      { op: 'addItem', sectionId: 'sec_inventory', item: { id: 'itm_socks', title: 'Calzini', done: true } },
      { op: 'addItem', sectionId: 'sec_flights', item: { id: 'itm_x', title: 'Extra', done: true } },
    ],
    NOW,
  );
  const inventory = res.trip.sections.find((s) => s.id === 'sec_inventory')!;
  const socks = inventory.items.find((i) => i.id === 'itm_socks')!;
  assert.equal(socks.done, true);
  const flights = res.trip.sections.find((s) => s.id === 'sec_flights')!;
  assert.equal(flights.items.find((i) => i.id === 'itm_x')!.done, false);
});

test('updateItem unisce i campi, rimuove quelli vuoti e aggiorna done/title/notes', () => {
  const trip = baseTrip();
  const res = applyOperations(
    trip,
    [
      {
        op: 'updateItem',
        sectionId: 'sec_flights',
        itemId: 'itm_flight',
        patch: { title: 'Volo andata (aggiornato)', fields: { seat: '12A', from: '' }, notes: 'Posto corridoio' },
      },
      { op: 'updateItem', sectionId: 'sec_inventory', itemId: 'itm_passport', patch: { done: true } },
      { op: 'updateItem', sectionId: 'sec_flights', itemId: 'itm_flight', patch: { done: true } },
    ],
    NOW,
  );
  assert.equal(res.skipped.length, 0);
  const flight = res.trip.sections[0].items[0];
  assert.equal(flight.title, 'Volo andata (aggiornato)');
  assert.deepEqual(flight.fields, { to: 'Lisbona', airline: 'TAP', seat: '12A' });
  assert.equal(flight.notes, 'Posto corridoio');
  assert.equal(flight.done, false);
  assert.equal(res.trip.sections[1].items[0].done, true);
  // Il campo `to` non toccato resta.
  assert.equal(flight.fields.to, 'Lisbona');
});

test('deleteItem e deleteSection rimuovono i dati giusti', () => {
  const trip = baseTrip();
  const res = applyOperations(
    trip,
    [
      { op: 'deleteItem', sectionId: 'sec_flights', itemId: 'itm_flight' },
      { op: 'deleteSection', sectionId: 'sec_inventory' },
    ],
    NOW,
  );
  assert.equal(res.applied.length, 2);
  assert.equal(res.trip.sections.length, 1);
  assert.equal(res.trip.sections[0].items.length, 0);
  assert.match(res.applied[1].label, /eliminata/i);
});

test('le operazioni su id inesistenti vengono saltate senza interrompere le altre', () => {
  const trip = baseTrip();
  const res = applyOperations(
    trip,
    [
      { op: 'addItem', sectionId: 'sec_missing', item: { id: 'itm_1', title: 'X' } },
      { op: 'updateItem', sectionId: 'sec_flights', itemId: 'itm_missing', patch: { done: true } },
      { op: 'deleteSection', sectionId: 'sec_missing' },
      { op: 'addSection', section: { id: 'sec_flights', type: 'notes', title: 'Duplicata', icon: '📝' } },
      { op: 'updateSection', sectionId: 'sec_flights', patch: { title: 'Voli e transfer' } },
    ],
    NOW,
  );
  assert.equal(res.skipped.length, 4);
  assert.equal(res.applied.length, 1);
  assert.equal(res.trip.sections[0].title, 'Voli e transfer');
});

test('parseOperation rifiuta dati malformati e pulisce quelli validi', () => {
  assert.equal(parseOperation(null), null);
  assert.equal(parseOperation({ op: 'boh' }), null);
  assert.equal(parseOperation({ op: 'addItem', sectionId: 's', item: { id: 'i', title: '   ' } }), null);
  assert.equal(parseOperation({ op: 'updateTrip', patch: {} }), null);
  assert.equal(parseOperation({ op: 'addItem', sectionId: 's', item: { title: 'Senza id' } })?.op, 'addItem');

  const parsed = parseOperation({
    op: 'updateItem',
    sectionId: 's',
    itemId: 'i',
    patch: { fields: { seat: ' 1A ', empty: '', bad: { nested: true } }, notes: 42, done: 'yes', unknown: true },
  });
  assert.deepEqual(parsed, { op: 'updateItem', sectionId: 's', itemId: 'i', patch: { fields: { seat: '1A', empty: '' } } });

  const tripPatch = parseOperation({ op: 'updateTrip', patch: { startDate: 'non-una-data', endDate: null, name: '  Nuovo  ', color: 'teal' } });
  assert.deepEqual(tripPatch, { op: 'updateTrip', patch: { name: 'Nuovo', color: 'teal', endDate: null } });

  const ops = parseOperations([
    { op: 'deleteItem', sectionId: 's', itemId: 'i' },
    { op: 'deleteItem', sectionId: '', itemId: 'i' },
    'stringa',
    { op: 'addSection', section: { id: 's2', type: 'inventario', title: 'X' } },
  ]);
  assert.equal(ops.length, 1);
});

test('etichette delle operazioni e titoli standard in inglese', () => {
  const trip = buildDemoTrip(new Date(2026, 7, 12));
  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  const passport = inventory.items.find((i) => i.title === 'Passaporto')!;
  const res = applyOperations(
    trip,
    [
      // titolo predefinito inglese su sezione standard → torna canonico, non personalizzato
      { op: 'updateSection', sectionId: trip.sections[0].id, patch: { title: 'Flights' } },
      { op: 'updateItem', sectionId: inventory.id, itemId: passport.id, patch: { done: false } },
      { op: 'addItem', sectionId: inventory.id, item: { id: 'itm_adapter', title: 'Adapter' } },
    ],
    NOW,
    'en',
  );
  assert.equal(res.skipped.length, 0);
  assert.deepEqual(
    res.applied.map((a) => a.label),
    ['Section “Flights” updated', 'Updated “Passaporto”', 'Added “Adapter” to Packing list'],
  );
  assert.equal(res.trip.sections[0].title, 'Voli');
  assert.equal(res.trip.sections[0].titleIsCustom, false);

  // una rinomina personalizzata resta in tutte le lingue
  const custom = applyOperations(
    trip,
    [{ op: 'updateSection', sectionId: trip.sections[0].id, patch: { title: 'Flights and trains' } }],
    NOW,
    'en',
  );
  assert.equal(custom.trip.sections[0].title, 'Flights and trains');
  assert.equal(custom.trip.sections[0].titleIsCustom, true);
  assert.equal(custom.applied[0].label, 'Section “Flights and trains” updated');

  // addSection con titolo predefinito inglese di una sezione mancante
  const noFood = createTrip({ name: 'Mini', sectionTypes: ['flights'] }, { id: 't_mini', now: '2026-09-01T10:00:00.000Z' });
  const added = applyOperations(
    noFood,
    [{ op: 'addSection', section: { id: 'sec_food', type: 'food', title: 'Food', icon: '🍝' } }],
    NOW,
    'en',
  );
  assert.equal(added.applied[0].label, 'Section “Food” created');
  assert.equal(added.trip.sections[1].title, 'Cibo');
  assert.equal(added.trip.sections[1].titleIsCustom, false);

  // una sezione personalizzata mantiene il titolo dato
  const gifts = applyOperations(
    noFood,
    [{ op: 'addSection', section: { id: 'sec_gifts', type: 'custom', title: 'Gifts', icon: '🎁' } }],
    NOW,
    'en',
  );
  assert.equal(gifts.applied[0].label, 'Section “Gifts” created');
  assert.equal(gifts.trip.sections[1].title, 'Gifts');
  assert.equal(gifts.trip.sections[1].titleIsCustom, true);
});

test('un link non valido non viene accettato come allegato', () => {
  const trip = baseTrip();
  const parsed = parseOperation({
    op: 'addItem',
    sectionId: 'sec_notes',
    item: {
      id: 'itm_n',
      title: 'Nota con link',
      attachments: [
        { id: 'a1', name: 'Ok', kind: 'link', uri: 'example.com/mappa' },
        { id: 'a2', name: 'Ko', kind: 'link', uri: 'javascript:alert(1)' },
      ],
    },
  });
  assert.ok(parsed && parsed.op === 'addItem');
  assert.equal(parsed.item.attachments?.length, 1);
  assert.equal(parsed.item.attachments?.[0].uri, 'https://example.com/mappa');
  // La sezione non esiste: l'operazione viene saltata.
  const res = applyOperations(trip, [parsed], NOW);
  assert.equal(res.applied.length, 0);
  assert.equal(res.skipped.length, 1);
});
