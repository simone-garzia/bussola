import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyOperations,
  buildDemoTrip,
  createTrip,
  sectionDisplayTitle,
  toISODate,
  weekdayIt,
  type Trip,
} from '@bussola/core';

import { AiError, type ProviderFetch, type ToolSpec } from './ai';
import { RequestError, handleChat, type ChatResponse } from './chat';
import type { ServerConfig } from './config';

const NOW = new Date(2026, 7, 12, 12, 0, 0);
const NOW_ISO = NOW.toISOString();

function config(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    aiBaseUrl: 'https://fake.local/v1',
    aiApiKey: 'test-key',
    aiModel: 'fake-model',
    aiMode: 'ai',
    aiTimeoutMs: 5000,
    aiExtraHeaders: {},
    corsOrigin: '*',
    ...overrides,
  };
}

interface RecordedCall {
  url: string;
  headers: Record<string, string>;
  body: {
    model: string;
    messages: { role: string; content: string | null; tool_calls?: unknown[]; tool_call_id?: string }[];
    tools?: ToolSpec[];
    tool_choice?: string;
  };
}

type FakeReply = { status?: number; json: unknown };

function fakeProvider(handler: (call: RecordedCall, index: number) => FakeReply) {
  const calls: RecordedCall[] = [];
  const fetchImpl: ProviderFetch = async (input, init) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries((init.headers ?? {}) as Record<string, string>)) headers[k.toLowerCase()] = v;
    const call: RecordedCall = { url: input, headers, body: JSON.parse(String(init.body)) };
    calls.push(call);
    const reply = handler(call, calls.length - 1);
    return new Response(JSON.stringify(reply.json), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { fetchImpl, calls };
}

function completion(message: Record<string, unknown>) {
  return { choices: [{ message: { role: 'assistant', ...message }, finish_reason: 'stop' }] };
}

function toolMessage(id: string, name: string, args: unknown) {
  return {
    choices: [
      {
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{ id, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } }],
        },
        finish_reason: 'tool_calls',
      },
    ],
  };
}

function lastToolPayload(call: RecordedCall): { ok: boolean; [k: string]: unknown } {
  const tools = call.body.messages.filter((m) => m.role === 'tool');
  assert.ok(tools.length > 0, 'atteso almeno un messaggio tool');
  return JSON.parse(tools[tools.length - 1].content ?? '{}') as { ok: boolean; [k: string]: unknown };
}

async function expectReject(promise: Promise<unknown>, check: (error: unknown) => boolean) {
  try {
    await promise;
  } catch (error) {
    assert.ok(check(error), `errore inatteso: ${String(error)}`);
    return;
  }
  assert.fail('la promise doveva essere rifiutata');
}

function chatBody(trip: Trip, message: string) {
  return { messages: [{ role: 'user', content: message }], trip: JSON.parse(JSON.stringify(trip)) };
}

test('modalità AI: tool call → risultato tool → risposta finale, con operazioni per l’app', async () => {
  const trip = buildDemoTrip(NOW);
  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  const { fetchImpl, calls } = fakeProvider((_call, index) => {
    if (index === 0) {
      return {
        json: toolMessage('call_1', 'add_checklist_items', {
          sectionId: inventory.id,
          titles: ['Adattatore universale', 'Occhiali da sole'],
          category: 'Elettronica',
        }),
      };
    }
    return { json: completion({ content: 'Ho aggiunto adattatore universale e occhiali da sole alla valigia.' }) };
  });

  const res = await handleChat(
    config(),
    chatBody(trip, 'Aggiungi adattatore universale e occhiali da sole in valigia'),
    { fetchImpl, now: NOW },
  );

  assert.equal(res.mode, 'ai');
  assert.equal(res.model, 'fake-model');
  assert.match(res.reply, /adattatore universale/);
  assert.equal(res.operations.length, 2);
  for (const op of res.operations) {
    assert.ok(op.op === 'addItem');
    if (op.op === 'addItem') {
      assert.equal(op.sectionId, inventory.id);
      assert.equal(op.item.fields?.category, 'Elettronica');
      assert.equal(op.item.done, false);
    }
  }
  // Le operazioni restituite sono applicabili all'app senza errori.
  const applied = applyOperations(trip, res.operations, NOW_ISO);
  assert.equal(applied.skipped.length, 0);
  assert.equal(applied.trip.sections.find((s) => s.type === 'inventory')!.items.length, 12);

  // Controlli sulla richiesta fatta al provider.
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://fake.local/v1/chat/completions');
  assert.equal(calls[0].headers.authorization, 'Bearer test-key');
  assert.equal(calls[0].body.model, 'fake-model');
  assert.equal(calls[0].body.tool_choice, 'auto');
  assert.equal(calls[0].body.tools?.length, 6);
  const system = calls[0].body.messages[0];
  assert.equal(system.role, 'system');
  assert.match(system.content ?? '', /Bussola AI/);
  assert.ok((system.content ?? '').includes(toISODate(NOW)), 'il prompt contiene la data di oggi');
  assert.ok((system.content ?? '').includes(weekdayIt(toISODate(NOW))), 'il prompt contiene il giorno della settimana');
  assert.ok((system.content ?? '').includes(inventory.id), 'il prompt contiene gli id delle sezioni');
  assert.deepEqual(calls[0].body.messages[1], {
    role: 'user',
    content: 'Aggiungi adattatore universale e occhiali da sole in valigia',
  });

  // Il secondo giro include la chiamata del modello e il risultato del tool.
  const toolMsg = calls[1].body.messages.find((m) => m.role === 'tool')!;
  assert.equal(toolMsg.tool_call_id, 'call_1');
  const payload = JSON.parse(toolMsg.content ?? '{}') as { ok: boolean; itemIds?: string[] };
  assert.equal(payload.ok, true);
  assert.equal(payload.itemIds?.length, 2);
});

test('modalità AI: più giri di tool, errori del modello corretti e sezione creata al volo', async () => {
  const trip = buildDemoTrip(NOW);
  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  const powerBank = inventory.items.find((i) => i.title === 'Power bank')!;

  const { fetchImpl, calls } = fakeProvider((call, index) => {
    if (index === 0) {
      return { json: toolMessage('c1', 'add_section', { title: 'Pranzo', type: 'custom', icon: '🍝' }) };
    }
    if (index === 1) {
      const created = lastToolPayload(call);
      assert.equal(created.ok, true);
      const newSectionId = created.sectionId as string;
      return {
        json: {
          choices: [
            {
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: 'c2',
                    type: 'function',
                    function: {
                      name: 'add_item',
                      arguments: JSON.stringify({ sectionId: newSectionId, title: 'Paella valenciana', fields: { place: 'Valencia', price: '14 €' } }),
                    },
                  },
                  {
                    id: 'c3',
                    type: 'function',
                    function: {
                      name: 'update_item',
                      arguments: JSON.stringify({ sectionId: inventory.id, itemId: 'itm_inesistente', done: true }),
                    },
                  },
                ],
              },
            },
          ],
        },
      };
    }
    if (index === 2) {
      const toolMessages = call.body.messages.filter((m) => m.role === 'tool');
      const lastTwo = toolMessages.slice(-2).map((m) => JSON.parse(m.content ?? '{}') as { ok: boolean });
      assert.equal(lastTwo[0].ok, true);
      assert.equal(lastTwo[1].ok, false, 'id sbagliato → errore restituito al modello');
      return {
        json: toolMessage('c4', 'update_item', { sectionId: inventory.id, itemId: powerBank.id, done: true }),
      };
    }
    return { json: completion({ content: 'Fatto: ho creato la sezione Pranzo, aggiunto la paella e spuntato il power bank.' }) };
  });

  const res = await handleChat(config(), chatBody(trip, 'Crea una sezione pranzo, aggiungi la paella e spunta il power bank'), {
    fetchImpl,
    now: NOW,
  });

  assert.equal(calls.length, 4);
  assert.deepEqual(
    res.operations.map((op) => op.op),
    ['addSection', 'addItem', 'updateItem'],
  );
  const applied = applyOperations(trip, res.operations, NOW_ISO);
  assert.equal(applied.skipped.length, 0);
  const lunch = applied.trip.sections.find((s) => s.title === 'Pranzo')!;
  assert.equal(lunch.type, 'custom');
  assert.equal(lunch.items[0].title, 'Paella valenciana');
  assert.equal(lunch.items[0].fields.place, 'Valencia');
  assert.equal(applied.trip.sections.some((s) => s.type === 'food' && s.title === 'Cibo'), true, 'la sezione Cibo originale resta');
  assert.equal(applied.trip.sections.find((s) => s.type === 'inventory')!.items.find((i) => i.id === powerBank.id)!.done, true);
  assert.match(res.reply, /Fatto/);
});

test('update_trip: data di fine precedente alla partenza rifiutata, poi corretta dal modello', async () => {
  const trip = buildDemoTrip(NOW);
  const { fetchImpl, calls } = fakeProvider((call, index) => {
    if (index === 0) return { json: toolMessage('u1', 'update_trip', { endDate: '2026-08-01' }) };
    if (index === 1) {
      const payload = lastToolPayload(call);
      assert.equal(payload.ok, false);
      assert.match(String(payload.error), /precede la partenza/);
      return { json: toolMessage('u2', 'update_trip', { startDate: '2026-09-10', endDate: '2026-09-15', name: 'Parigi di lusso' }) };
    }
    return { json: completion({ content: 'Ho spostato il viaggio a settembre.' }) };
  });

  const res = await handleChat(config(), chatBody(trip, 'Sposta il viaggio a settembre e rinominalo'), { fetchImpl, now: NOW });
  assert.equal(calls.length, 3);
  assert.deepEqual(res.operations, [
    { op: 'updateTrip', patch: { name: 'Parigi di lusso', startDate: '2026-09-10', endDate: '2026-09-15' } },
  ]);
  const applied = applyOperations(trip, res.operations, NOW_ISO);
  assert.equal(applied.trip.startDate, '2026-09-10');
  assert.equal(applied.trip.name, 'Parigi di lusso');
});

test('argomenti tool malformati: il modello riceve l’errore e può riprendersi', async () => {
  const { fetchImpl, calls } = fakeProvider((call, index) => {
    if (index === 0) return { json: toolMessage('bad1', 'add_item', '{questo non è json') };
    if (index === 1) {
      const payload = lastToolPayload(call);
      assert.equal(payload.ok, false);
      return { json: completion({ content: 'Mi dispiace, non sono riuscito ad aggiungerlo. Puoi ripetere?' }) };
    }
    return { json: completion({ content: 'impensabile' }) };
  });
  const res = await handleChat(config(), chatBody(buildDemoTrip(NOW), 'Aggiungi una cosa'), { fetchImpl, now: NOW });
  assert.equal(res.operations.length, 0);
  assert.match(res.reply, /non sono riuscito/);
  assert.equal(calls.length, 2);
});

test('limite di giri tool: dopo 6 round chiede una risposta finale senza altri tool', async () => {
  const trip = buildDemoTrip(NOW);
  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  const { fetchImpl, calls } = fakeProvider((call, index) => {
    if (call.body.tool_choice === 'none') return { json: completion({ content: 'Ho aggiunto diverse cose, ecco fatto.' }) };
    return {
      json: toolMessage(`call_${index}`, 'add_item', { sectionId: inventory.id, title: `Elemento ${index + 1}` }),
    };
  });
  const res = await handleChat(config(), chatBody(trip, 'Aggiungi tante cose'), { fetchImpl, now: NOW });
  assert.equal(calls.length, 7);
  assert.equal(calls[6].body.tool_choice, 'none');
  assert.equal(res.operations.length, 6);
  assert.match(res.reply, /ecco fatto/);
});

test('errori del provider: chiave rifiutata, errore generico, timeout, rete assente', async () => {
  const body = chatBody(buildDemoTrip(NOW), 'Ciao');

  const auth = fakeProvider(() => ({ status: 401, json: { error: { message: 'Incorrect API key provided' } } }));
  await expectReject(handleChat(config(), body, { fetchImpl: auth.fetchImpl, now: NOW }), (e) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.code, 'ai_auth');
    assert.equal(e.status, 502);
    assert.match(e.message, /AI_API_KEY/);
    return true;
  });

  const limit = fakeProvider(() => ({ status: 429, json: { error: { message: 'rate limited' } } }));
  await expectReject(handleChat(config(), body, { fetchImpl: limit.fetchImpl, now: NOW }), (e) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.code, 'ai_rate_limit');
    return true;
  });

  const broken = fakeProvider(() => ({ status: 500, json: { error: { message: 'upstream esploso' } } }));
  await expectReject(handleChat(config(), body, { fetchImpl: broken.fetchImpl, now: NOW }), (e) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.code, 'ai_provider_error');
    assert.match(e.message, /upstream esploso/);
    return true;
  });

  const timeoutFetch: ProviderFetch = async () => {
    const err = new Error('The operation was aborted due to timeout');
    err.name = 'TimeoutError';
    throw err;
  };
  await expectReject(handleChat(config(), body, { fetchImpl: timeoutFetch, now: NOW }), (e) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.code, 'ai_timeout');
    assert.equal(e.status, 504);
    return true;
  });

  const offlineFetch: ProviderFetch = async () => {
    throw new TypeError('fetch failed');
  };
  await expectReject(handleChat(config(), body, { fetchImpl: offlineFetch, now: NOW }), (e) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.code, 'ai_unreachable');
    assert.equal(e.status, 502);
    return true;
  });
});

test('senza chiave API in modalità auto risponde l’assistente demo, senza chiamate di rete', async () => {
  let called = 0;
  const fetchImpl: ProviderFetch = async () => {
    called += 1;
    throw new Error('non dovrebbe essere chiamato');
  };
  const trip = buildDemoTrip(NOW);
  const powerBank = trip.sections.find((s) => s.type === 'inventory')!.items.find((i) => i.title === 'Power bank')!;
  const res: ChatResponse = await handleChat(
    config({ aiMode: 'auto', aiApiKey: '' }),
    chatBody(trip, 'Segna il power bank come fatto'),
    { fetchImpl, now: NOW },
  );
  assert.equal(called, 0);
  assert.equal(res.mode, 'demo');
  assert.equal(res.operations.length, 1);
  const applied = applyOperations(trip, res.operations, NOW_ISO);
  assert.equal(applied.trip.sections.find((s) => s.type === 'inventory')!.items.find((i) => i.id === powerBank.id)!.done, true);
});

test('validazione della richiesta', async () => {
  const trip = buildDemoTrip(NOW);
  const cases: unknown[] = [
    null,
    { messages: [], trip },
    { messages: [{ role: 'assistant', content: 'ciao' }], trip },
    { messages: [{ role: 'user', content: 'ciao' }], trip: null },
    { messages: [{ role: 'user', content: '   ' }], trip },
    { messages: [{ role: 'user', content: 'ciao' }], trip: { name: '' } },
  ];
  for (const body of cases) {
    await expectReject(handleChat(config({ aiMode: 'demo' }), body, { now: NOW }), (e) => {
      assert.ok(e instanceof RequestError);
      assert.equal(e.status, 400);
      return true;
    });
  }
});

test('la cronologia viene limitata agli ultimi 20 messaggi e il viaggio viene ripulito', async () => {
  const trip = buildDemoTrip(NOW);
  const messages: { role: string; content: string }[] = [];
  for (let i = 0; i < 30; i += 1) {
    messages.push({ role: i % 2 === 0 ? 'user' : 'assistant', content: `messaggio ${i}` });
  }
  const { fetchImpl, calls } = fakeProvider(() => ({ json: completion({ content: 'ok' }) }));
  const res = await handleChat(
    config(),
    {
      messages: [
        { role: 'system', content: 'ignorami' },
        ...messages,
        { role: 'tool', content: 'ignorami anche tu' },
        { role: 'user', content: 'ultima richiesta' },
      ],
      trip: { ...JSON.parse(JSON.stringify(trip)), id: undefined },
    },
    { fetchImpl, now: NOW },
  );
  assert.equal(res.operations.length, 0);
  const sent = calls[0].body.messages;
  // system + al massimo 20 messaggi di cronologia
  assert.equal(sent.length, 21);
  assert.equal(sent[0].role, 'system');
  assert.equal(sent[sent.length - 1].content, 'ultima richiesta');
  assert.ok(sent.slice(1).every((m) => m.role === 'user' || m.role === 'assistant'));
});

test('modalità AI forzata senza chiave: il provider risponde 401 e l’errore è spiegato', async () => {
  const { fetchImpl } = fakeProvider(() => ({ status: 401, json: { error: { message: 'no key' } } }));
  await expectReject(
    handleChat(config({ aiMode: 'ai', aiApiKey: '' }), chatBody(buildDemoTrip(NOW), 'ciao'), { fetchImpl, now: NOW }),
    (e) => e instanceof AiError && e.code === 'ai_auth',
  );
});

test('modalità AI in inglese: prompt, titoli localizzati e risposta del provider', async () => {
  const trip = buildDemoTrip(NOW);
  const { fetchImpl, calls } = fakeProvider(() => ({
    json: completion({ content: 'Here are three tips for your trip.' }),
  }));
  const res = await handleChat(
    config(),
    { messages: [{ role: 'user', content: 'Give me three tips for this trip' }], trip, locale: 'en' },
    { fetchImpl, now: NOW },
  );
  assert.equal(res.mode, 'ai');
  assert.match(res.reply, /three tips/);
  const system = calls[0].body.messages[0].content ?? '';
  assert.match(system, /You are "Bussola AI"/);
  assert.match(system, /Always reply in English/);
  assert.ok(system.includes('Wednesday 2026-08-12'), 'data e giorno in inglese nel prompt');
  assert.match(system, /"title":"Flights"/);
  assert.equal(/"title":"Voli"/.test(system), false);
  assert.deepEqual(calls[0].body.messages[1], { role: 'user', content: 'Give me three tips for this trip' });
});

test('modalità AI in inglese: add_section con titolo predefinito inglese resta una sezione standard', async () => {
  const trip = createTrip({ name: 'Mini trip', sectionTypes: ['flights'] }, { id: 'trip_mini', now: '2026-09-01T10:00:00.000Z' });
  const { fetchImpl, calls } = fakeProvider((call, index) => {
    if (index === 0) return { json: toolMessage('s1', 'add_section', { title: 'Food', type: 'food' }) };
    if (index === 1) {
      const payload = lastToolPayload(call);
      assert.equal(payload.ok, true);
      assert.equal(payload.title, 'Food');
      return {
        json: toolMessage('s2', 'add_item', {
          sectionId: payload.sectionId,
          title: 'Paella',
          fields: { place: 'Valencia' },
        }),
      };
    }
    return { json: completion({ content: 'Added a Food section with Paella.' }) };
  });
  const res = await handleChat(
    config(),
    { messages: [{ role: 'user', content: 'Add paella to a new food section' }], trip, locale: 'en' },
    { fetchImpl, now: NOW },
  );
  assert.equal(calls.length, 3);
  assert.deepEqual(res.operations.map((op) => op.op), ['addSection', 'addItem']);
  const first = res.operations[0];
  assert.ok(first.op === 'addSection');
  if (first.op === 'addSection') {
    assert.equal(first.section.type, 'food');
    assert.equal(first.section.title, 'Cibo');
    assert.equal(first.section.icon, '🍝');
  }
  const applied = applyOperations(trip, res.operations, NOW_ISO, 'en');
  const food = applied.trip.sections.find((s) => s.type === 'food')!;
  assert.equal(food.titleIsCustom, false);
  assert.equal(sectionDisplayTitle(food, 'en'), 'Food');
  assert.equal(sectionDisplayTitle(food, 'it'), 'Cibo');
});

test('errori del provider e risposte demo in inglese', async () => {
  const { fetchImpl } = fakeProvider(() => ({ status: 401, json: { error: { message: 'Incorrect API key' } } }));
  await expectReject(
    handleChat(
      config(),
      { messages: [{ role: 'user', content: 'Hello' }], trip: buildDemoTrip(NOW), locale: 'en' },
      { fetchImpl, now: NOW },
    ),
    (e) => {
      assert.ok(e instanceof AiError);
      assert.equal(e.code, 'ai_auth');
      assert.match(e.message, /rejected the API key/);
      return true;
    },
  );

  let called = 0;
  const noNet: ProviderFetch = async () => {
    called += 1;
    throw new Error('unexpected');
  };
  const demo = await handleChat(
    config({ aiMode: 'auto', aiApiKey: '' }),
    { messages: [{ role: 'user', content: "What's missing?" }], trip: buildDemoTrip(NOW, 'en'), locale: 'en' },
    { fetchImpl: noNet, now: NOW },
  );
  assert.equal(called, 0);
  assert.equal(demo.mode, 'demo');
  assert.match(demo.reply, /You still need to pack/);
});
