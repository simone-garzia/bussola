import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import test from 'node:test';

import type { ProviderFetch } from './ai';
import { createJsonCache } from './cache';
import { loadConfig, type ServerConfig } from './config';
import { handleGeoRoute, handleGeoSearch } from './geo';
import { createApiServer } from './http';
import {
  extractConfirmationHeuristic,
  extractDateHeuristic,
  extractLinkHeuristic,
  extractTimeHeuristic,
  handleBookingImport,
  heuristicBookingExtract,
  htmlToText,
} from './import';
import { extractWikiSectionEntries, handleSuggestFood, handleSuggestStays } from './suggest';

function config(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return { ...loadConfig({}), ...overrides };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const NOW = new Date(2026, 11, 27, 10, 0, 0);

const WIKITEXT = `== Mangiare ==
=== Budget ===
* Croissant e pain au chocolat — Colazione francese in ogni boulangerie.
* Steak frites — Bistrot di quartiere, chiedere la cottura "à point".
* [https://example.com Escargots] — Da provare come antipasto, con pane fresco.
=== Fascia media ===
* '''Bouillon Chartier''' — Cucina francese classica in una sala storica.
== Dormire ==
* Montmartre — Ideale per chi vuole un'atmosfera da villaggio e prezzi medi.
* Le Marais — Centrale, ricco di bistrot e musei, perfetto per il primo viaggio.
== Come arrivare ==
* Aereo — Dall'Italia in due ore.
`;

interface FakeCalls {
  urls: string[];
}

function fakeWorld(): { fetchImpl: ProviderFetch; calls: FakeCalls } {
  const calls: FakeCalls = { urls: [] };
  const fetchImpl: ProviderFetch = async (input, init) => {
    calls.urls.push(input);
    const url = new URL(input);
    if (url.hostname === 'nominatim.openstreetmap.org') {
      return json([
        { lat: '48.8566', lon: '2.3522', name: 'Parigi', display_name: 'Parigi, Île-de-France, Francia', type: 'city' },
        { lat: '48.8606', lon: '2.3376', name: 'Museo del Louvre', display_name: 'Museo del Louvre, Rue de Rivoli, Parigi, Francia', type: 'museum' },
      ]);
    }
    if (url.hostname === 'routing.openstreetmap.de') {
      return json({ code: 'Ok', routes: [{ distance: 4321.4, duration: 1200.2 }] });
    }
    if (url.hostname === 'it.wikivoyage.org' || url.hostname === 'en.wikivoyage.org') {
      if (url.searchParams.get('list') === 'search') {
        return json({ query: { search: [{ title: url.hostname.startsWith('it') ? 'Parigi' : 'Paris' }] } });
      }
      if (url.searchParams.get('action') === 'parse') {
        return json({ parse: { wikitext: WIKITEXT } });
      }
      return json({}, 404);
    }
    if (url.hostname === 'overpass-api.de') {
      const decoded = decodeURIComponent(String(init.body));
      assert.ok(decoded.includes('data='));
      if (decoded.includes('tourism')) {
        return json({
          elements: [
            { type: 'node', lat: 48.887, lon: 2.339, tags: { name: 'Hôtel des Abbesses', tourism: 'hotel', stars: '3', 'addr:street': 'Rue des Abbesses', 'addr:housenumber': '18' } },
            { type: 'node', lat: 48.86, lon: 2.35, tags: { name: 'Le Marais Hostel', tourism: 'hostel' } },
          ],
        });
      }
      return json({
        elements: [
          { type: 'node', lat: 48.86, lon: 2.34, tags: { name: 'Le Bistrot', amenity: 'restaurant', cuisine: 'french', 'addr:street': 'Rue de Rivoli', 'addr:housenumber': '10' } },
          { type: 'way', center: { lat: 48.85, lon: 2.3 }, tags: { name: 'Café Lumière', amenity: 'cafe' } },
          { type: 'node', lat: 48.86, lon: 2.34, tags: { amenity: 'restaurant' } },
        ],
      });
    }
    if (url.hostname === 'booking.example') {
      return new Response('<html><head><title>Prenotazione</title><script>x()</script></head><body><h1>Visita guidata al Louvre</h1><p>Data: 16 gennaio 2027 ore 09:30</p><p>Codice prenotazione: LOUVRE-123</p></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    if (url.hostname === 'fake.local') {
      return json({
        choices: [
          {
            message: {
              content: '```json\n{"dishes":[{"name":"Croissant","description":"Colazione francese"},{"name":"Steak frites","description":"Piatto di carne"}]}\n```',
            },
          },
        ],
      });
    }
    return json({ error: 'not found' }, 404);
  };
  return { fetchImpl, calls };
}

test('geo search: Nominatim, cache e validazione', async () => {
  const { fetchImpl, calls } = fakeWorld();
  const cache = createJsonCache();
  const deps = { fetchImpl, cache, now: () => NOW.getTime(), nominatimMinIntervalMs: 0 };

  const res = await handleGeoSearch(config(), { q: 'Louvre Parigi', lang: 'it', limit: '5' }, deps);
  assert.equal(res.results.length, 2);
  assert.equal(res.results[0].name, 'Parigi');
  assert.equal(res.results[0].lat, 48.8566);
  assert.ok(res.results[1].label.includes('Louvre'));
  assert.equal(calls.urls.length, 1);
  assert.ok(calls.urls[0].includes('accept-language=it'));
  assert.ok(calls.urls[0].includes('q=Louvre%20Parigi'));

  // Seconda chiamata identica: dalla cache, nessuna nuova richiesta.
  const again = await handleGeoSearch(config(), { q: 'louvre parigi', lang: 'it' }, deps);
  assert.equal(again.results.length, 2);
  assert.equal(calls.urls.length, 1);

  await assert.rejects(() => handleGeoSearch(config(), { q: 'a' }, deps), (error: unknown) => {
    return (error as { code?: string; status?: number }).code === 'missing_query' && (error as { status?: number }).status === 400;
  });

  // Servizio giù: 502 localizzato.
  const failing: ProviderFetch = async () => {
    throw new Error('offline');
  };
  await assert.rejects(
    () => handleGeoSearch(config(), { q: 'Kyoto', lang: 'en' }, { fetchImpl: failing, cache: createJsonCache(), now: () => NOW.getTime(), nominatimMinIntervalMs: 0 }),
    (error: unknown) => (error as { code?: string }).code === 'geo_unavailable' && /unavailable/i.test((error as Error).message),
  );
});

test('geo route: OSRM con cache, fallback a stima e mezzi pubblici', async () => {
  const { fetchImpl, calls } = fakeWorld();
  const cache = createJsonCache();
  const deps = { fetchImpl, cache, now: () => NOW.getTime(), nominatimMinIntervalMs: 0 };
  const query = { from: '48.8606,2.3376', to: '48.8584,2.2945', mode: 'walking', lang: 'it' };

  const res = await handleGeoRoute(config(), query, deps);
  assert.equal(res.estimated, false);
  assert.equal(res.source, 'osrm');
  assert.equal(res.distanceMeters, 4321);
  assert.equal(res.durationSeconds, 1200);
  assert.ok(calls.urls[0].includes('/routed-foot/route/v1/foot/2.337600,48.860600;2.294500,48.858400'));
  assert.equal(calls.urls.length, 1);

  const cached = await handleGeoRoute(config(), query, deps);
  assert.deepEqual(cached, res);
  assert.equal(calls.urls.length, 1);

  // Routing giù: stima locale, nessun errore.
  const failing: ProviderFetch = async () => {
    throw new Error('offline');
  };
  const est = await handleGeoRoute(config(), query, { fetchImpl: failing, cache: createJsonCache(), now: () => NOW.getTime() });
  assert.equal(est.estimated, true);
  assert.equal(est.source, 'estimate');
  assert.ok(est.distanceMeters > 3000 && est.durationSeconds > 1800);

  // Mezzi pubblici: nessuna chiamata, solo stima.
  const transit = await handleGeoRoute(config(), { ...query, mode: 'transit' }, deps);
  assert.equal(transit.estimated, true);
  assert.equal(calls.urls.length, 1);

  await assert.rejects(() => handleGeoRoute(config(), { ...query, from: 'roma' }, deps), (error: unknown) => (error as { code?: string }).code === 'bad_point');
  await assert.rejects(() => handleGeoRoute(config(), { ...query, mode: 'bici' }, deps), (error: unknown) => (error as { code?: string }).code === 'bad_mode');
});

test('Wikivoyage: estrazione della sezione con sottosezioni e pulizia del markup', () => {
  const food = extractWikiSectionEntries(WIKITEXT, 'food');
  assert.equal(food.length, 4);
  assert.equal(food[0].name, 'Croissant e pain au chocolat');
  assert.ok(food[0].description.includes('Colazione francese'));
  assert.equal(food[2].name, 'Escargots');
  assert.ok(food[2].description.includes('Da provare come antipasto'));
  assert.equal(food[3].name, 'Bouillon Chartier');
  const stays = extractWikiSectionEntries(WIKITEXT, 'stays');
  assert.equal(stays.length, 2);
  assert.equal(stays[0].name, 'Montmartre');
  assert.ok(stays[0].description.includes('atmosfera da villaggio'));
  // La sezione "Come arrivare" non entra nei suggerimenti.
  assert.ok(!stays.some((entry) => entry.name.includes('Aereo')));
  assert.deepEqual(extractWikiSectionEntries('== Altro ==\n* niente da vedere qui', 'food'), []);

  // Sezioni in prosa (Wikivoyage italiano) e template di elenco {{sleep}}.
  const prose = `== Dove mangiare ==
Se alloggiate in centro indirizzatevi a "[http://example.com Le Tastevin] {{dead link|2020}}" al 46 di Rue Saint-Louis. Il locale serve cucina francese e non è grande.

=== Prezzi modici ===
Se vi piacciono ristoranti famigliari, vi segnalo Restaurant de Bourgogne che si trova al 26 di rue des Vinaigriers, con una buona cucina tradizionale francese.

== Dove alloggiare ==
<!--* {{sleep|nome=Commentato|descrizione=Non deve comparire}}-->
* {{sleep|name=Hôtel des Abbesses|content=Camere accoglienti a Montmartre, vicino alla metro.}}
* {{sleep|nome=Le Marais Hostel|descrizione=Ostello economico e centrale.}}
== Altro ==
* Da non prendere`;
  const foodProse = extractWikiSectionEntries(prose, 'food');
  assert.equal(foodProse.length, 2);
  assert.equal(foodProse[0].name, 'Le Tastevin');
  assert.ok(foodProse[0].description.includes('cucina francese'));
  assert.equal(foodProse[1].name, 'Se vi piacciono ristoranti famigliari');
  const staysTemplates = extractWikiSectionEntries(prose, 'stays');
  assert.equal(staysTemplates.length, 2);
  assert.equal(staysTemplates[0].name, 'Hôtel des Abbesses');
  assert.ok(staysTemplates[0].description.includes('Montmartre'));
  assert.equal(staysTemplates[1].name, 'Le Marais Hostel');
});

test('suggest food (demo, senza AI): Wikivoyage + Overpass, cache e refresh', async () => {
  const { fetchImpl, calls } = fakeWorld();
  const cache = createJsonCache();
  const deps = { fetchImpl, cache, now: () => NOW.getTime(), nominatimMinIntervalMs: 0 };
  const cfg = config({ aiMode: 'demo', aiApiKey: '' });

  const res = await handleSuggestFood(cfg, { destination: 'Parigi', locale: 'it' }, deps);
  assert.equal(res.ai, false);
  assert.equal(res.sources.dishes, 'wikivoyage');
  assert.equal(res.sources.places, 'osm');
  assert.equal(res.dishes.length, 4);
  assert.equal(res.places.length, 2);
  assert.equal(res.places[0].name, 'Le Bistrot');
  assert.equal(res.places[0].address, 'Rue de Rivoli 10');
  assert.equal(res.places[0].cuisine, 'french');
  assert.equal(res.places[0].priceLevel, 2);
  assert.equal(res.places[1].name, 'Café Lumière');
  assert.equal(res.places[1].priceLevel, 1);
  assert.equal(res.places[0].rating, undefined);
  assert.ok(res.center && Math.abs(res.center.lat - 48.8566) < 0.001);
  assert.equal(res.generatedAt, NOW.toISOString());

  const requestsAfterFirst = calls.urls.length;
  const cached = await handleSuggestFood(cfg, { destination: 'parigi', locale: 'it' }, deps);
  assert.deepEqual(cached, res);
  assert.equal(calls.urls.length, requestsAfterFirst);

  const refreshed = await handleSuggestFood(cfg, { destination: 'Parigi', locale: 'it', refresh: true }, deps);
  assert.equal(refreshed.generatedAt, NOW.toISOString());
  assert.ok(calls.urls.length > requestsAfterFirst);

  await assert.rejects(() => handleSuggestFood(cfg, { destination: '' }, deps), (error: unknown) => (error as { code?: string }).code === 'missing_destination');
});

test('suggest food e stays con AI: usa il modello e ripiega su Wikivoyage se la risposta è invalida', async () => {
  const { fetchImpl, calls } = fakeWorld();
  const cfg = config({ aiMode: 'ai', aiApiKey: 'test-key', aiBaseUrl: 'https://fake.local/v1', aiModel: 'fake-model' });
  const deps = { fetchImpl, cache: createJsonCache(), now: () => NOW.getTime(), nominatimMinIntervalMs: 0 };

  const food = await handleSuggestFood(cfg, { destination: 'Parigi', locale: 'it' }, deps);
  assert.equal(food.ai, true);
  assert.equal(food.sources.dishes, 'ai');
  assert.deepEqual(food.dishes.map((d) => d.name), ['Croissant', 'Steak frites']);
  assert.ok(calls.urls.some((u) => u.includes('/chat/completions')));

  // Per le zone il provider finto risponde con un JSON senza "areas": fallback Wikivoyage.
  const stays = await handleSuggestStays(cfg, { destination: 'Parigi', locale: 'it' }, deps);
  assert.equal(stays.sources.areas, 'wikivoyage');
  assert.equal(stays.areas.length, 2);
  assert.equal(stays.areas[0].name, 'Montmartre');
});

test('suggest stays (demo): zone da Wikivoyage con cache', async () => {
  const { fetchImpl, calls } = fakeWorld();
  const deps = { fetchImpl, cache: createJsonCache(), now: () => NOW.getTime(), nominatimMinIntervalMs: 0 };
  const cfg = config({ aiMode: 'demo', aiApiKey: '' });
  const res = await handleSuggestStays(cfg, { destination: 'Parigi', locale: 'it' }, deps);
  assert.equal(res.sources.areas, 'wikivoyage');
  assert.equal(res.areas.length, 2);
  assert.equal(res.sources.places, 'osm');
  assert.equal(res.places.length, 2);
  const hotel = res.places.find((p) => p.name === 'Hôtel des Abbesses')!;
  const hostel = res.places.find((p) => p.name === 'Le Marais Hostel')!;
  assert.equal(hotel.rating, 3);
  assert.equal(hotel.priceLevel, 2);
  assert.equal(hostel.kind, 'hostel');
  assert.equal(hostel.priceLevel, 1);
  // Ordinati per distanza dal centro (48.8566, 2.3522): l'ostello è più vicino dell'hotel a Montmartre.
  assert.equal(res.places[0].name, 'Le Marais Hostel');
  const n = calls.urls.length;
  const again = await handleSuggestStays(cfg, { destination: 'Parigi', locale: 'it' }, deps);
  assert.deepEqual(again, res);
  assert.equal(calls.urls.length, n);
});

test('import prenotazione: euristiche senza AI', () => {
  assert.equal(extractDateHeuristic('Biglietto 2027-01-16 ore 09:30'), '2027-01-16');
  assert.equal(extractDateHeuristic('Data: 16/01/2027'), '2027-01-16');
  assert.equal(extractDateHeuristic('Data: 05/02/2027'), '2027-02-05');
  assert.equal(extractDateHeuristic('16 gennaio 2027'), '2027-01-16');
  assert.equal(extractDateHeuristic('January 16, 2027'), '2027-01-16');
  assert.equal(extractDateHeuristic('31/02/2027'), null);
  assert.equal(extractTimeHeuristic('Inizio ore 9:30, ingresso'), '09:30');
  assert.equal(extractTimeHeuristic('at 17.45 sharp'), '17:45');
  assert.equal(extractTimeHeuristic('nessun orario'), null);
  assert.equal(extractConfirmationHeuristic('Codice prenotazione: LOUVRE-123'), 'LOUVRE-123');
  assert.equal(extractConfirmationHeuristic('Booking reference ABC123XY'), 'ABC123XY');
  assert.equal(extractConfirmationHeuristic('nessun codice qui'), null);
  assert.equal(extractLinkHeuristic('Apri https://example.com/ticket/42.'), 'https://example.com/ticket/42');

  const extracted = heuristicBookingExtract(
    'Visita guidata al Louvre\nIndirizzo: Rue de Rivoli 75001 Parigi\nData: 16 gennaio 2027 ore 09:30\nCodice prenotazione: LOUVRE-123\nhttps://example.com/ticket/42',
    'louvre_booking.pdf',
  );
  assert.equal(extracted.source, 'heuristic');
  assert.equal(extracted.title, 'louvre booking');
  assert.equal(extracted.fields.date, '2027-01-16');
  assert.equal(extracted.fields.time, '09:30');
  assert.equal(extracted.fields.confirmation, 'LOUVRE-123');
  assert.equal(extracted.fields.link, 'https://example.com/ticket/42');
  assert.equal(extracted.fields.address, 'Rue de Rivoli 75001 Parigi');
});

test('import prenotazione: PDF (testo), link, errori e AI', async () => {
  const { fetchImpl } = fakeWorld();
  const cfg = config({ aiMode: 'demo', aiApiKey: '' });
  const pdfText = 'Museo del Louvre\nData: 16 gennaio 2027 ore 09:30\nCodice prenotazione: LOUVRE-123';
  const pdfBase64 = Buffer.from('%PDF-finto').toString('base64');

  const fromPdf = await handleBookingImport(cfg, { pdfBase64, filename: 'biglietto-louvre.pdf', locale: 'it' }, {
    fetchImpl,
    extractPdf: async () => pdfText,
  });
  assert.equal(fromPdf.source, 'heuristic');
  assert.equal(fromPdf.title, 'biglietto louvre');
  assert.equal(fromPdf.fields.date, '2027-01-16');
  assert.equal(fromPdf.fields.time, '09:30');
  assert.equal(fromPdf.fields.confirmation, 'LOUVRE-123');

  // PDF scansionato (nessun testo) → 422 con messaggio localizzato.
  await assert.rejects(
    () => handleBookingImport(cfg, { pdfBase64, locale: 'en' }, { fetchImpl, extractPdf: async () => '   ' }),
    (error: unknown) => (error as { code?: string }).code === 'pdf_no_text' && /scan/i.test((error as Error).message),
  );

  // Link pubblico: scarica l'HTML, estrae testo e dati.
  const fromUrl = await handleBookingImport(cfg, { url: 'https://booking.example/ticket/1', locale: 'it' }, { fetchImpl });
  assert.equal(fromUrl.fields.date, '2027-01-16');
  assert.equal(fromUrl.fields.time, '09:30');
  assert.equal(fromUrl.fields.confirmation, 'LOUVRE-123');
  assert.ok(fromUrl.textPreview.includes('Visita guidata al Louvre'));

  // Link locale/privato: rifiutato.
  await assert.rejects(
    () => handleBookingImport(cfg, { url: 'http://127.0.0.1:8787/api/health', locale: 'it' }, { fetchImpl }),
    (error: unknown) => (error as { code?: string }).code === 'url_not_allowed',
  );
  await assert.rejects(() => handleBookingImport(cfg, {}, { fetchImpl }), (error: unknown) => (error as { code?: string }).code === 'missing_source');

  // Con AI: il modello compila i campi.
  const aiCfg = config({ aiMode: 'ai', aiApiKey: 'test-key', aiBaseUrl: 'https://fake.local/v1', aiModel: 'fake-model' });
  const aiWorld: ProviderFetch = async (input) => {
    if (input.includes('/chat/completions')) {
      return json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Visita guidata al Louvre',
                place: 'Museo del Louvre',
                type: 'Visita guidata',
                address: 'Rue de Rivoli, Parigi',
                date: '2027-01-16',
                time: '9:30',
                price: '35 €',
                confirmation: 'LOUVRE-123',
                link: 'https://example.com/ticket/42',
              }),
            },
          },
        ],
      });
    }
    return json({}, 404);
  };
  const withAi = await handleBookingImport(aiCfg, { text: 'Qualsiasi testo', locale: 'it' }, { fetchImpl: aiWorld });
  assert.equal(withAi.source, 'ai');
  assert.equal(withAi.title, 'Visita guidata al Louvre');
  assert.equal(withAi.fields.time, '09:30');
  assert.equal(withAi.fields.address, 'Rue de Rivoli, Parigi');
  assert.equal(withAi.fields.place, 'Museo del Louvre');
});

test('htmlToText rimuove script, stili e tag', () => {
  assert.equal(htmlToText('<style>a{}</style><p>Ciao&nbsp;<b>mondo</b></p><script>x</script>'), 'Ciao mondo');
});

test('HTTP: nuovi endpoint geo, suggest e import', async () => {
  const { fetchImpl } = fakeWorld();
  const cfg = config({ aiMode: 'demo', aiApiKey: '', port: 0, host: '127.0.0.1' });
  const server: Server = createApiServer(cfg, {
    log: () => {},
    fetchImpl,
    now: NOW,
    cache: createJsonCache(),
    nominatimMinIntervalMs: 0,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  try {
    const root = await (await fetch(`${base}/`)).json() as { endpoints: Record<string, string> };
    assert.ok(root.endpoints.geoSearch && root.endpoints.suggestFood && root.endpoints.importBooking);

    const search = await fetch(`${base}/api/geo/search?q=Louvre&lang=it`);
    assert.equal(search.status, 200);
    const searchBody = await search.json() as { results: { name: string }[] };
    assert.equal(searchBody.results.length, 2);

    const route = await fetch(`${base}/api/geo/route?from=48.8606,2.3376&to=48.8584,2.2945&mode=walking`);
    assert.equal(route.status, 200);
    const routeBody = await route.json() as { distanceMeters: number; estimated: boolean };
    assert.equal(routeBody.estimated, false);
    assert.equal(routeBody.distanceMeters, 4321);

    const bad = await fetch(`${base}/api/geo/route?from=xx&to=48.8584,2.2945`);
    assert.equal(bad.status, 400);
    const badBody = await bad.json() as { code: string };
    assert.equal(badBody.code, 'bad_point');

    const suggest = await fetch(`${base}/api/suggest/food`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Parigi', locale: 'it' }),
    });
    assert.equal(suggest.status, 200);
    const suggestBody = await suggest.json() as { dishes: unknown[]; places: unknown[] };
    assert.ok(suggestBody.dishes.length >= 2 && suggestBody.places.length >= 1);

    const stays = await fetch(`${base}/api/suggest/stays`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Parigi', locale: 'it' }),
    });
    assert.equal(stays.status, 200);
    const staysBody = await stays.json() as { areas: unknown[] };
    assert.equal(staysBody.areas.length, 2);

    const imported = await fetch(`${base}/api/import/booking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Museo del Louvre\n16 gennaio 2027 ore 09:30\nCodice prenotazione: LOUVRE-123', locale: 'it' }),
    });
    assert.equal(imported.status, 200);
    const importedBody = await imported.json() as { fields: Record<string, string>; source: string };
    assert.equal(importedBody.source, 'heuristic');
    assert.equal(importedBody.fields.date, '2027-01-16');
    assert.equal(importedBody.fields.confirmation, 'LOUVRE-123');

    const invalid = await fetch(`${base}/api/suggest/food`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: '', locale: 'en' }),
    });
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json() as { code: string; error: string };
    assert.equal(invalidBody.code, 'missing_destination');
    assert.ok(/destination/i.test(invalidBody.error));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
