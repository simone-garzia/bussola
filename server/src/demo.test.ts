import assert from 'node:assert/strict';
import test from 'node:test';

import { applyOperations, buildDemoTrip, createTrip, type Trip } from '@bussola/core';

import { runDemoAssistant } from './demo';

const NOW = new Date(2026, 7, 12, 12, 0, 0);
const NOW_ISO = NOW.toISOString();

function demo(): Trip {
  return buildDemoTrip(NOW);
}

function applyAll(trip: Trip, result: ReturnType<typeof runDemoAssistant>): Trip {
  const res = applyOperations(trip, result.operations, NOW_ISO);
  assert.equal(res.skipped.length, 0, `operazioni non applicate: ${JSON.stringify(res.skipped)}`);
  assert.equal(res.applied.length, result.operations.length);
  return res.trip;
}

function inventory(trip: Trip) {
  return trip.sections.find((s) => s.type === 'inventory')!;
}

test('riepilogo: "cosa manca?" elenca le cose non ancora pronte', () => {
  const trip = demo();
  const res = runDemoAssistant({ trip, message: 'Cosa manca?', now: NOW });
  assert.equal(res.operations.length, 0);
  assert.match(res.reply, /Mancano ancora 8 cose in valigia/);
  assert.match(res.reply, /«Power bank»/);
  assert.match(res.reply, /Inventario: 2\/10 pronti/);
});

test('aggiunge più elementi alla checklist con una sola richiesta', () => {
  const trip = demo();
  const res = runDemoAssistant({
    trip,
    message: 'Aggiungi in valigia occhiali da sole, k-way e crema solare',
    now: NOW,
  });
  assert.equal(res.operations.length, 3);
  assert.ok(res.operations.every((op) => op.op === 'addItem'));
  assert.match(res.reply, /«Occhiali da sole»/);
  assert.match(res.reply, /«K-way»/);
  assert.match(res.reply, /«Crema solare»/);
  assert.match(res.reply, /In valigia: 2\/13/);

  const updated = applyAll(trip, res);
  const inv = inventory(updated);
  assert.equal(inv.items.length, 13);
  assert.ok(inv.items.some((i) => i.title === 'Crema solare'));
});

test('spunta un elemento già fatto e suggerisce come aggiungere quelli mancanti', () => {
  const already = runDemoAssistant({ trip: demo(), message: 'Segna il passaporto come fatto', now: NOW });
  assert.equal(already.operations.length, 0);
  assert.match(already.reply, /già segnato come pronto/);

  const missing = runDemoAssistant({ trip: demo(), message: 'Segna la bussola come fatta', now: NOW });
  assert.equal(missing.operations.length, 0);
  assert.match(missing.reply, /Non trovo «Bussola» nella checklist/);
});

test('"ho messo il power bank in valigia" segna l’elemento giusto', () => {
  const trip = demo();
  const powerBank = inventory(trip).items.find((i) => i.title === 'Power bank')!;
  const res = runDemoAssistant({ trip, message: 'Ho messo il power bank in valigia', now: NOW });
  assert.equal(res.operations.length, 1);
  const op = res.operations[0];
  assert.equal(op.op, 'updateItem');
  if (op.op === 'updateItem') {
    assert.equal(op.sectionId, inventory(trip).id);
    assert.equal(op.itemId, powerBank.id);
    assert.deepEqual(op.patch, { done: true });
  }
  assert.match(res.reply, /In valigia: 3\/10/);

  const updated = applyAll(trip, res);
  assert.equal(inventory(updated).items.find((i) => i.id === powerBank.id)!.done, true);
});

test('aggiunge un elemento a una sezione esistente citata alla fine', () => {
  const trip = demo();
  const res = runDemoAssistant({
    trip,
    message: 'Aggiungi cena al ristorante Da Mario alla sezione cibo',
    now: NOW,
  });
  assert.equal(res.operations.length, 1);
  const op = res.operations[0];
  assert.ok(op.op === 'addItem');
  const food = trip.sections.find((s) => s.type === 'food')!;
  if (op.op === 'addItem') {
    assert.equal(op.sectionId, food.id);
    assert.equal(op.item.title, 'Cena al ristorante Da Mario');
  }
  assert.match(res.reply, /Aggiunto «Cena al ristorante Da Mario» in Cibo/);

  const updated = applyAll(trip, res);
  assert.equal(updated.sections.find((s) => s.type === 'food')!.items.length, 4);
});

test('crea automaticamente una sezione standard mancante', () => {
  const trip = createTrip({ name: 'Lisbona', sectionTypes: ['inventory'], startDate: '2026-09-10' }, { now: NOW_ISO });
  // L'inventario è vuoto: la richiesta "alla sezione cibo" non deve finire nella valigia.
  const res = runDemoAssistant({ trip, message: 'Aggiungi paella alla sezione cibo', now: NOW });
  assert.equal(res.operations.length, 2);
  assert.equal(res.operations[0].op, 'addSection');
  assert.equal(res.operations[1].op, 'addItem');
  assert.match(res.reply, /Ho creato la sezione «Cibo»/);

  const updated = applyAll(trip, res);
  const food = updated.sections.find((s) => s.type === 'food')!;
  assert.equal(food.items[0].title, 'Paella');
  assert.equal(food.items[0].fields.category, undefined);
});

test('crea una sezione personalizzata e poi ci aggiunge elementi', () => {
  const trip = demo();
  const created = runDemoAssistant({ trip, message: 'Crea sezione regali', now: NOW });
  assert.equal(created.operations.length, 1);
  const op = created.operations[0];
  assert.ok(op.op === 'addSection');
  if (op.op === 'addSection') {
    assert.equal(op.section.type, 'custom');
    assert.equal(op.section.title, 'Regali');
    assert.equal(op.section.icon, '📌');
  }

  const withSection = applyAll(trip, created);
  const existing = runDemoAssistant({ trip: withSection, message: 'Crea sezione regali', now: NOW });
  assert.equal(existing.operations.length, 0);
  assert.match(existing.reply, /esiste già/);

  const added = runDemoAssistant({
    trip: withSection,
    message: 'Aggiungi profumo per la zia alla sezione regali',
    now: NOW,
  });
  assert.equal(added.operations.length, 1);
  const withItem = applyAll(withSection, added);
  const gifts = withItem.sections.find((s) => s.title === 'Regali')!;
  assert.equal(gifts.items[0].title, 'Profumo per la zia');
});

test('aggiunge note preservando accenti e maiuscole', () => {
  const trip = demo();
  const res = runDemoAssistant({
    trip,
    message: 'Aggiungi una nota: ricordarsi l’adattatore e il caricabatterie',
    now: NOW,
  });
  assert.equal(res.operations.length, 1);
  const op = res.operations[0];
  assert.ok(op.op === 'addItem');
  if (op.op === 'addItem') {
    assert.equal(op.item.notes, 'ricordarsi l’adattatore e il caricabatterie');
    assert.match(op.item.title ?? '', /^Ricordarsi l’adattatore/);
  }
  const updated = applyAll(trip, res);
  const notes = updated.sections.find((s) => s.type === 'notes')!;
  assert.equal(notes.items.length, 4);
  assert.equal(notes.items[3].notes, 'ricordarsi l’adattatore e il caricabatterie');
  assert.match(notes.items[3].title, /^Ricordarsi l’adattatore/);
});

test('sezione inesistente: risponde senza modificare nulla', () => {
  const res = runDemoAssistant({
    trip: demo(),
    message: 'Aggiungi un libro alla sezione biblioteca',
    now: NOW,
  });
  assert.equal(res.operations.length, 0);
  assert.match(res.reply, /Non trovo la sezione «biblioteca»/);
  assert.match(res.reply, /«Cibo»/);
});

test('saluti, domande e comandi incompresi ricevono risposte utili', () => {
  const greeting = runDemoAssistant({ trip: demo(), message: 'Ciao!', now: NOW });
  assert.match(greeting.reply, /modalità demo/);
  assert.match(greeting.reply, /aggiungi in valigia/);

  const question = runDemoAssistant({ trip: demo(), message: 'Cosa posso visitare a Parigi?', now: NOW });
  assert.equal(question.operations.length, 0);
  assert.match(question.reply, /non ho un modello AI/);

  const unknown = runDemoAssistant({ trip: demo(), message: 'blablabla', now: NOW });
  assert.equal(unknown.operations.length, 0);
  assert.match(unknown.reply, /Non ho capito il comando/);
});

test('"aggiungi ... alla checklist" e "aggiungi alla checklist ..." funzionano in entrambe le forme', () => {
  const a = runDemoAssistant({ trip: demo(), message: 'Aggiungi il gelo alla checklist', now: NOW });
  const b = runDemoAssistant({ trip: demo(), message: 'Aggiungi alla checklist il gelo', now: NOW });
  for (const res of [a, b]) {
    assert.equal(res.operations.length, 1);
    const op = res.operations[0];
    assert.ok(op.op === 'addItem');
    if (op.op === 'addItem') assert.equal(op.item.title, 'Gelo');
  }
});

test('demo in inglese: riepilogo, checklist, spunta, sezioni, note e domande', () => {
  const trip = buildDemoTrip(NOW, 'en');
  const call = (message: string, base: Trip = trip) => runDemoAssistant({ trip: base, message, now: NOW, locale: 'en' });

  const summary = call("What's missing from my suitcase?");
  assert.equal(summary.operations.length, 0);
  assert.match(summary.reply, /You still need to pack 8 items/);
  assert.match(summary.reply, /Packing list: 2\/10 packed/);
  assert.match(summary.reply, /Flights: 2 items/);

  const add = call('Add adapter and sunglasses to my packing list');
  assert.equal(add.operations.length, 2);
  assert.match(add.reply, /“Adapter”, “Sunglasses”/);
  assert.match(add.reply, /In your suitcase: 2\/12/);
  const withAdd = applyAll(trip, add);
  assert.equal(inventory(withAdd).items.length, 12);

  const powerBank = inventory(withAdd).items.find((i) => i.title === 'Power bank')!;
  const packed = call("I've packed the power bank", withAdd);
  assert.equal(packed.operations.length, 1);
  const packedOp = packed.operations[0];
  assert.ok(packedOp.op === 'updateItem');
  if (packedOp.op === 'updateItem') assert.equal(packedOp.itemId, powerBank.id);
  assert.match(packed.reply, /Done! “Power bank” is packed/);
  const withPacked = applyAll(withAdd, packed);
  assert.equal(inventory(withPacked).items.find((i) => i.id === powerBank.id)!.done, true);

  const already = call('Mark the passport as packed', withPacked);
  assert.equal(already.operations.length, 0);
  assert.match(already.reply, /already marked as packed/);

  const food = call('Add dinner at Da Mario to the food section', withPacked);
  assert.equal(food.operations.length, 1);
  const foodOp = food.operations[0];
  assert.ok(foodOp.op === 'addItem');
  if (foodOp.op === 'addItem') {
    assert.equal(foodOp.sectionId, withPacked.sections.find((s) => s.type === 'food')!.id);
    assert.equal(foodOp.item.title, 'Dinner at Da Mario');
  }
  assert.match(food.reply, /Added “Dinner at Da Mario” to Food/);
  const withFood = applyAll(withPacked, food);

  const created = call('Create a gifts section', withFood);
  assert.equal(created.operations.length, 1);
  const secOp = created.operations[0];
  assert.ok(secOp.op === 'addSection');
  if (secOp.op === 'addSection') {
    assert.equal(secOp.section.type, 'custom');
    assert.equal(secOp.section.title, 'Gifts');
    assert.equal(secOp.section.icon, '📌');
  }
  assert.match(created.reply, /Section “Gifts” created/);
  const withGifts = applyAll(withFood, created);

  const existing = call('Create a food section', withGifts);
  assert.equal(existing.operations.length, 0);
  assert.match(existing.reply, /already exists/);

  // "Add <item> to the <section> section" aggiunge un elemento e non crea una sezione
  const scarf = call('Add a scarf to the gifts section', withGifts);
  assert.equal(scarf.operations.length, 1);
  assert.equal(scarf.operations[0].op, 'addItem');
  assert.match(scarf.reply, /Added “Scarf” to Gifts/);
  assert.equal(scarf.reply.includes('created'), false);
  const withScarf = applyAll(withGifts, scarf);
  assert.equal(withScarf.sections.find((s) => s.title === 'Gifts')!.items[0].title, 'Scarf');
  assert.equal(withScarf.sections.some((s) => s.title.startsWith('Scarf')), false);

  const note = call('Add a note: remember the adapter', withScarf);
  assert.equal(note.operations.length, 1);
  assert.match(note.reply, /Note added to “Notes”/);
  const withNote = applyAll(withScarf, note);
  const notes = withNote.sections.find((s) => s.type === 'notes')!.items;
  assert.match(notes[notes.length - 1].title, /^Remember the adapter/);

  const missing = call('Add a ticket to the museum section', withNote);
  assert.equal(missing.operations.length, 0);
  assert.match(missing.reply, /can't find a “museum” section/);

  const question = call('What should I see in Paris?', withNote);
  assert.equal(question.operations.length, 0);
  assert.match(question.reply, /demo mode/);

  const help = call('Hello', withNote);
  assert.match(help.reply, /demo mode/);
  assert.match(help.reply, /packing list/);
});

test('un viaggio creato in italiano risponde ai comandi inglesi usando i tipi di sezione', () => {
  const italianTrip = buildDemoTrip(NOW);
  const summary = runDemoAssistant({ trip: italianTrip, message: 'What is missing?', now: NOW, locale: 'en' });
  assert.match(summary.reply, /Flights: 2 items/);
  const added = runDemoAssistant({ trip: italianTrip, message: 'Mark the power bank as packed', now: NOW, locale: 'en' });
  assert.equal(added.operations.length, 1);
  const applied = applyAll(italianTrip, added);
  assert.equal(inventory(applied).items.find((i) => i.title === 'Power bank')!.done, true);
});
