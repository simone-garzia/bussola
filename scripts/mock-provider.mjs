/**
 * Finto provider compatibile OpenAI per provare Bussola in modalità AI senza chiave.
 *
 * Avvio:   npm run mock-ai        (porta 9797)
 * Server:  imposta AI_BASE_URL=http://127.0.0.1:9797/v1, AI_API_KEY=mock, AI_MODEL=mock-gpt
 *
 * Comportamento: a ogni richiesta crea (se manca) la sezione "Passeggiate",
 * aggiunge "Passeggiata a Belém" e spunta il primo elemento non ancora pronto
 * dell'inventario. Utile solo per test manuali dell'interfaccia.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 9797);

function completion(message) {
  return {
    id: `chatcmpl-mock-${Date.now()}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: 'mock-gpt',
    choices: [{ index: 0, message: { role: 'assistant', ...message }, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }],
  };
}

function toolCalls(list) {
  return completion({
    content: null,
    tool_calls: list.map(([id, name, args]) => ({
      id,
      type: 'function',
      function: { name, arguments: JSON.stringify(args) },
    })),
  });
}

function parseTripSnapshot(systemContent) {
  // Il prompt di sistema è in italiano ("STATO ATTUALE DEL VIAGGIO (JSON):") oppure in inglese
  // ("CURRENT TRIP STATE (JSON):") a seconda della lingua dell'interfaccia.
  const markers = ['STATO ATTUALE DEL VIAGGIO (JSON):', 'CURRENT TRIP STATE (JSON):'];
  const marker = markers.find((m) => systemContent.includes(m));
  if (!marker) return null;
  const start = systemContent.indexOf(marker);
  const jsonStart = systemContent.indexOf('{', start);
  const endMarkers = ['\n\nCampi consigliati', '\n\nRecommended fields'];
  const end = endMarkers.map((m) => systemContent.indexOf(m, jsonStart)).find((i) => i >= 0) ?? -1;
  if (jsonStart < 0 || end < 0) return null;
  try {
    return JSON.parse(systemContent.slice(jsonStart, end));
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || !req.url?.endsWith('/chat/completions')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Not found' } }));
    return;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Invalid JSON' } }));
    return;
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  const english = system.includes('Always reply in English');
  const sectionTitle = english ? 'Walks' : 'Passeggiate';
  const itemTitle = english ? 'Walk to Belém' : 'Passeggiata a Belém';
  const trip = parseTripSnapshot(system);
  const lastUserIndex = messages.map((m) => m.role).lastIndexOf('user');
  const afterUser = messages.slice(lastUserIndex + 1);
  const toolResults = afterUser.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content || '{}'));

  let payload;
  if (body.tool_choice === 'none' || !trip) {
    payload = completion({
      content: english ? 'I could not plan the test update.' : 'Non sono riuscito a pianificare la modifica di prova.',
    });
  } else if (toolResults.length === 0) {
    const existing = trip.sections?.find((s) => s.title === sectionTitle);
    if (existing) {
      payload = toolCalls([
        ['mock_add', 'add_item', { sectionId: existing.id, title: itemTitle, notes: 'Added by the test provider.' }],
      ]);
    } else {
      payload = toolCalls([['mock_sec', 'add_section', { title: sectionTitle, type: 'custom', icon: '🚶' }]]);
    }
  } else if (toolResults.length === 1 || (toolResults.length === 2 && toolResults[0].ok === false)) {
    const first = toolResults[0];
    const existing = trip.sections?.find((s) => s.title === sectionTitle);
    const sectionId = first.sectionId ?? existing?.id;
    if (!sectionId) {
      payload = completion({
        content: english ? 'I could not create the test section.' : 'Non sono riuscito a creare la sezione di prova.',
      });
    } else {
      const calls = [
        ['mock_add', 'add_item', { sectionId, title: itemTitle, notes: english ? 'Added by the test provider.' : 'Mock: aggiunto dal provider di prova.' }],
      ];
      const inventory = trip.sections?.find((s) => s.type === 'inventory');
      const nextItem = inventory?.items?.find((i) => !i.done);
      if (nextItem) {
        calls.push(['mock_check', 'update_item', { sectionId: inventory.id, itemId: nextItem.id, done: true }]);
      }
      payload = toolCalls(calls);
    }
  } else {
    const inventory = trip.sections?.find((s) => s.type === 'inventory');
    const checked = toolResults.find((r) => r.ok && r.updated?.includes('done'));
    const lines = english
      ? [
          'Done! Here is what I updated in your trip:',
          '- created the **Walks** section',
          '- added **Walk to Belém**',
          checked ? '- ticked one packing-list item' : '- your packing list was already complete',
          '',
          '_Reply generated by the test provider (`npm run mock-ai`)._',
        ]
      : [
          'Fatto! Ecco cosa ho aggiornato nel viaggio:',
          '- creata la sezione **Passeggiate**',
          '- aggiunta **Passeggiata a Belém**',
          checked ? '- spuntato un elemento della valigia' : '- la valigia era già completa',
          '',
          '_Risposta generata dal provider di prova (`npm run mock-ai`)._',
        ];
    payload = completion({ content: lines.join('\n') });
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Provider AI finto in ascolto su http://127.0.0.1:${PORT}/v1`);
});
