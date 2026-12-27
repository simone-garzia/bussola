import assert from 'node:assert/strict';
import test from 'node:test';

import type { ProviderFetch } from './ai';
import { createJsonCache } from './cache';
import { loadConfig, type ServerConfig } from './config';
import { handleGeoRoute } from './geo';
import { detectImageMime, handleBookingImport } from './import';
import { applyFoodPrefs, type PlaceSuggestion, type TextSuggestion } from './suggest';
import { handleWeather } from './weather';

function config(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return { ...loadConfig({}), ...overrides };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

test('meteo: geocodifica destinazione, normalizza Open-Meteo e usa la cache', async () => {
  const urls: string[] = [];
  const fetchImpl: ProviderFetch = async (input) => {
    urls.push(input);
    const url = new URL(input);
    if (url.hostname === 'nominatim.openstreetmap.org') {
      return json([{ name: 'Parigi', display_name: 'Parigi, Francia', lat: '48.8566', lon: '2.3522' }]);
    }
    if (url.hostname === 'api.open-meteo.com') {
      return json({
        daily: {
          time: ['2027-03-01', '2027-03-02'],
          weather_code: [0, 61],
          temperature_2m_max: [16.54, 12],
          temperature_2m_min: [7, 5.25],
          precipitation_probability_max: [5, 80],
        },
      });
    }
    throw new Error(`host inatteso: ${url.hostname}`);
  };
  const cache = createJsonCache();
  const deps = { fetchImpl, cache, now: () => Date.parse('2026-12-27T10:00:00Z'), nominatimMinIntervalMs: 0 };
  const res = await handleWeather(config(), { destination: 'Parigi', lang: 'it' }, deps);
  assert.equal(res.units, 'metric');
  assert.equal(res.days.length, 2);
  assert.deepEqual(res.days[0], { date: '2027-03-01', code: 0, tMax: 16.5, tMin: 7, precipitation: 5 });
  assert.equal(res.days[1].precipitation, 80);
  assert.equal(res.days[1].tMin, 5.3);
  assert.ok(urls.some((u) => u.includes('api.open-meteo.com') && u.includes('latitude=48.8566')));
  const cached = await handleWeather(config(), { destination: 'Parigi', lang: 'it' }, deps);
  assert.deepEqual(cached, res);
  assert.equal(urls.filter((u) => u.includes('open-meteo')).length, 1);
  await assert.rejects(
    () => handleWeather(config(), { destination: '', lang: 'en' }, deps),
    (error: unknown) => (error as { code?: string }).code === 'missing_destination',
  );
});

test('geo route: il tracciato OSRM diventa geometry [lat, lng]', async () => {
  const fetchImpl: ProviderFetch = async () =>
    json({
      routes: [
        {
          distance: 1234.6,
          duration: 900,
          geometry: { type: 'LineString', coordinates: [[2.3376, 48.8606], [2.335, 48.859], [2.2945, 48.8584]] },
        },
      ],
    });
  const res = await handleGeoRoute(
    config(),
    { from: '48.8606,2.3376', to: '48.8584,2.2945', mode: 'walking', lang: 'it' },
    { fetchImpl, cache: createJsonCache(), now: () => 1 },
  );
  assert.equal(res.source, 'osrm');
  assert.deepEqual(res.geometry, [
    [48.8606, 2.3376],
    [48.859, 2.335],
    [48.8584, 2.2945],
  ]);
  // Senza geometry dal provider, il campo resta assente.
  const noGeo: ProviderFetch = async () => json({ routes: [{ distance: 100, duration: 60 }] });
  const plain = await handleGeoRoute(
    config(),
    { from: '48.8606,2.3376', to: '48.8584,2.2945', mode: 'walking', lang: 'it' },
    { fetchImpl: noGeo, cache: createJsonCache(), now: () => 1 },
  );
  assert.equal(plain.geometry, undefined);
});

test('import prenotazione da foto: OCR iniettabile ed errori localizzati', async () => {
  const imageBase64 = Buffer.from('finta-immagine').toString('base64');
  let seenMime = '';
  const res = await handleBookingImport(
    config(),
    { imageBase64, mimeType: 'image/png', filename: 'biglietto.png', locale: 'it' },
    {
      extractImage: async (_data, mime, locale) => {
        seenMime = mime;
        assert.equal(locale, 'it');
        return 'Museo del Louvre\n16 gennaio 2027 ore 09:30\nCodice prenotazione: LOUVRE-123';
      },
    },
  );
  assert.equal(seenMime, 'image/png');
  assert.equal(res.source, 'heuristic');
  assert.equal(res.fields.date, '2027-01-16');
  assert.equal(res.fields.time, '09:30');
  assert.equal(res.fields.confirmation, 'LOUVRE-123');

  await assert.rejects(
    () => handleBookingImport(config(), { imageBase64, locale: 'it' }, { extractImage: async () => '   ' }),
    (error: unknown) => (error as { code?: string }).code === 'image_no_text',
  );
  await assert.rejects(
    () => handleBookingImport(config(), { imageBase64, locale: 'it' }, { extractImage: async () => { throw new Error('boom'); } }),
    (error: unknown) => (error as { code?: string }).code === 'image_invalid',
  );

  // Senza OCR iniettato, i byte che non sono un'immagine valida vengono rifiutati subito (niente tesseract).
  await assert.rejects(
    () => handleBookingImport(config(), { imageBase64: Buffer.from('non una immagine').toString('base64'), mimeType: 'image/png', locale: 'it' }),
    (error: unknown) => (error as { code?: string }).code === 'image_invalid' && (error as { status?: number }).status === 422,
  );
  const pngHeader = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
  assert.equal(detectImageMime(pngHeader), 'image/png');
  assert.equal(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(detectImageMime(Buffer.from('RIFF0000WEBP0000')), 'image/webp');
  assert.equal(detectImageMime(Buffer.from('testo qualsiasi')), null);
});

test('preferenze cibo: stile e budget filtrano senza svuotare i risultati', () => {
  const dishes: TextSuggestion[] = [
    { name: 'Steak frites', description: 'Carne di manzo con patatine', priceLevel: 3 },
    { name: 'Insalata di verdure', description: 'Verdure di stagione', priceLevel: 1 },
    { name: 'Pizza margherita', description: 'Pomodoro e mozzarella', priceLevel: 1 },
  ];
  const places: PlaceSuggestion[] = [
    { name: 'Bistrot Carne', kind: 'restaurant', cuisine: 'steak', priceLevel: 3, lat: 1, lng: 1 },
    { name: 'Veg Point', kind: 'restaurant', cuisine: 'vegan', priceLevel: 1, lat: 1, lng: 1 },
    { name: 'Pizza Veg', kind: 'restaurant', cuisine: 'vegetarian;italian', priceLevel: 2, lat: 1, lng: 1 },
    { name: 'Street Kebab', kind: 'fast_food', cuisine: 'kebab', priceLevel: 1, lat: 1, lng: 1 },
  ];
  const veg = applyFoodPrefs(dishes, places, { foodStyle: 'vegetarian', budget: 'any' });
  assert.equal(veg.dishes[0].name, 'Insalata di verdure');
  assert.ok(!veg.dishes.some((d) => d.name === 'Steak frites'));
  assert.equal(veg.places[0].name, 'Veg Point');

  const low = applyFoodPrefs(dishes, places, { foodStyle: 'any', budget: 'low' });
  assert.ok(!low.dishes.some((d) => d.name === 'Steak frites'));
  assert.ok(!low.places.some((p) => p.name === 'Bistrot Carne'));

  const street = applyFoodPrefs(dishes, places, { foodStyle: 'street', budget: 'any' });
  assert.ok(street.places.some((p) => p.name === 'Street Kebab'));

  // Nessun risultato adatto: si restituiscono comunque i dati originali.
  const none = applyFoodPrefs(dishes, places, { foodStyle: 'fine', budget: 'high' });
  assert.ok(none.places.length > 0);
  const same = applyFoodPrefs(dishes, places, { foodStyle: 'any', budget: 'any' });
  assert.deepEqual(same, { dishes, places });
});
