import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';

import { buildDemoTrip } from '@bussola/core';

import type { ProviderFetch } from './ai';
import type { ServerConfig } from './config';
import { createApiServer } from './http';
import type { Server } from 'node:http';

const NOW = new Date(2026, 7, 12, 12, 0, 0);

function demoConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    aiBaseUrl: 'https://fake.local/v1',
    aiApiKey: '',
    aiModel: 'fake-model',
    aiMode: 'demo',
    aiTimeoutMs: 5000,
    aiExtraHeaders: {},
    corsOrigin: '*',
    ...overrides,
  };
}

async function startServer(config: ServerConfig, fetchImpl?: ProviderFetch): Promise<{ server: Server; base: string }> {
  const server = createApiServer(config, { log: () => {}, fetchImpl, now: NOW });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${port}` };
}

async function stopServer(server: Server): Promise<void> {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

let demo: { server: Server; base: string };

before(async () => {
  demo = await startServer(demoConfig());
});

after(async () => {
  await stopServer(demo.server);
});

test('GET /api/health descrive la modalità senza esporre segreti', async () => {
  const res = await fetch(`${demo.base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.mode, 'demo');
  assert.equal(body.model, null);
  assert.equal(JSON.stringify(body).includes('key'), false);
});

test('preflight CORS', async () => {
  const res = await fetch(`${demo.base}/api/ai/chat`, { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.match(res.headers.get('access-control-allow-methods') ?? '', /POST/);
  assert.match(res.headers.get('access-control-allow-headers') ?? '', /Content-Type/);
});

test('POST /api/ai/chat in modalità demo restituisce risposta e operazioni', async () => {
  const trip = buildDemoTrip(NOW);
  const res = await fetch(`${demo.base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'Aggiungi in valigia il pigiama' }],
      trip,
    }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { reply: string; mode: string; operations: { op: string; sectionId?: string }[] };
  assert.equal(body.mode, 'demo');
  assert.match(body.reply, /Pigiama/);
  assert.equal(body.operations.length, 1);
  assert.equal(body.operations[0].op, 'addItem');
  assert.equal(body.operations[0].sectionId, trip.sections.find((s) => s.type === 'inventory')!.id);
});

test('errori di richiesta: JSON non valido, campi mancanti, endpoint sconosciuto', async () => {
  const badJson = await fetch(`${demo.base}/api/ai/chat`, { method: 'POST', body: '{rotto' });
  assert.equal(badJson.status, 400);
  assert.equal(((await badJson.json()) as { code: string }).code, 'invalid_json');

  const empty = await fetch(`${demo.base}/api/ai/chat`, { method: 'POST' });
  assert.equal(empty.status, 400);
  assert.equal(((await empty.json()) as { code: string }).code, 'empty_body');

  const missing = await fetch(`${demo.base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [], trip: null }),
  });
  assert.equal(missing.status, 400);
  assert.equal(((await missing.json()) as { code: string }).code, 'missing_messages');

  const notFound = await fetch(`${demo.base}/api/nope`);
  assert.equal(notFound.status, 404);
  assert.equal(((await notFound.json()) as { code: string }).code, 'not_found');

  const root = await fetch(`${demo.base}/`);
  assert.equal(root.status, 200);
});

test('corpo troppo grande → 413', async () => {
  const huge = JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(600 * 1024) }], trip: {} });
  const res = await fetch(`${demo.base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: huge,
  }).catch((error: unknown) => error as Error);
  if (res instanceof Error) {
    // Alcuni runtime di fetch possono segnalare la connessione chiusa dal server: accettabile.
    assert.match(res.message, /fetch failed|socket|ECONNRESET|terminated/i);
  } else {
    assert.equal(res.status, 413);
    assert.equal(((await res.json()) as { code: string }).code, 'payload_too_large');
  }
});

test('gli errori del provider AI diventano risposte JSON pulite (502) senza dettagli sensibili', async () => {
  const failingFetch: ProviderFetch = async () =>
    new Response(JSON.stringify({ error: { message: 'Incorrect API key sk-segreto' } }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  const ai = await startServer(
    demoConfig({ aiMode: 'ai', aiApiKey: 'sk-segreto', aiModel: 'gpt-test' }),
    failingFetch,
  );
  try {
    const res = await fetch(`${ai.base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Ciao' }],
        trip: buildDemoTrip(NOW),
      }),
    });
    assert.equal(res.status, 502);
    const body = (await res.json()) as { error: string; code: string };
    assert.equal(body.code, 'ai_auth');
    assert.match(body.error, /AI_API_KEY/);
    assert.equal(JSON.stringify(body).includes('sk-segreto'), false);

    const health = (await (await fetch(`${ai.base}/api/health`)).json()) as { mode: string; model: string };
    assert.equal(health.mode, 'ai');
    assert.equal(health.model, 'gpt-test');
  } finally {
    await stopServer(ai.server);
  }
});

test('modalità AI via HTTP: il tool call del provider aggiorna il viaggio restituendo operazioni', async () => {
  const trip = buildDemoTrip(NOW);
  const inventory = trip.sections.find((s) => s.type === 'inventory')!;
  const passport = inventory.items.find((i) => i.title === 'Passaporto')!;
  let call = 0;
  const fetchImpl: ProviderFetch = async () => {
    call += 1;
    const payload =
      call === 1
        ? {
            choices: [
              {
                message: {
                  role: 'assistant',
                  content: null,
                  tool_calls: [
                    {
                      id: 'x1',
                      type: 'function',
                      function: {
                        name: 'update_item',
                        arguments: JSON.stringify({ sectionId: inventory.id, itemId: passport.id, done: false }),
                      },
                    },
                  ],
                },
              },
            ],
          }
        : { choices: [{ message: { role: 'assistant', content: 'Ho tolto la spunta al passaporto.' } }] };
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const ai = await startServer(demoConfig({ aiMode: 'ai', aiApiKey: 'k' }), fetchImpl);
  try {
    const res = await fetch(`${ai.base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Il passaporto non è ancora pronto' }], trip }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { mode: string; operations: unknown[]; reply: string };
    assert.equal(body.mode, 'ai');
    assert.equal(body.operations.length, 1);
    assert.match(body.reply, /passaporto/);
    assert.equal(call, 2);
  } finally {
    await stopServer(ai.server);
  }
});
