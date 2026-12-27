import { haversineMeters, normalizeLocale, sanitizeGeo, type Locale } from '@bussola/core';

import type { ProviderFetch } from './ai';
import { createJsonCache, type JsonCache } from './cache';
import { RequestError } from './chat';
import {
  DEFAULT_GEO_USER_AGENT,
  DEFAULT_OVERPASS_URL,
  DEFAULT_WIKIVOYAGE_URL_EN,
  DEFAULT_WIKIVOYAGE_URL_IT,
  type ServerConfig,
} from './config';
import { geocodeDestination, type GeoDeps } from './geo';
import { aiAvailable, callAiJson } from './llm';

/**
 * Suggerimenti automatici e gratuiti per Cibo e Pernottamenti:
 * - piatti tipici / zone: AI se configurata, altrimenti Wikivoyage (nessuna chiave);
 * - locali dove mangiare: OpenStreetMap via Overpass API (nessuna chiave).
 * Tutto con cache (7 giorni per i testi, 24 ore per i POI) e fallback sicuri.
 */

export interface TextSuggestion {
  name: string;
  description: string;
  /** Fascia di prezzo indicativa (1 = €, 2 = €€, 3 = €€€). Stima, può mancare. */
  priceLevel?: 1 | 2 | 3;
}

export interface PlaceSuggestion {
  name: string;
  kind: string;
  cuisine?: string;
  address?: string;
  lat: number;
  lng: number;
  /** Fasca di prezzo stimata dalla categoria (nessun listino gratuito disponibile). */
  priceLevel?: 1 | 2 | 3;
  /** Valutazione disponibile nella fonte (per ora: stelle OSM delle strutture). */
  rating?: number;
}

export interface FoodSuggestResponse {
  destination: string;
  locale: Locale;
  center: { lat: number; lng: number; label?: string } | null;
  dishes: TextSuggestion[];
  places: PlaceSuggestion[];
  generatedAt: string;
  sources: { dishes: 'ai' | 'wikivoyage' | 'none'; places: 'osm' | 'none' };
  ai: boolean;
}

export interface StaysSuggestResponse {
  destination: string;
  locale: Locale;
  center: { lat: number; lng: number; label?: string } | null;
  areas: TextSuggestion[];
  /** Strutture reali da OpenStreetMap (senza prezzi/disponibilità). */
  places: PlaceSuggestion[];
  generatedAt: string;
  sources: { areas: 'ai' | 'wikivoyage' | 'none'; places: 'osm' | 'none' };
  ai: boolean;
}

export type FoodStylePref = 'any' | 'local' | 'vegetarian' | 'vegan' | 'street' | 'fine';
export type BudgetPref = 'any' | 'low' | 'mid' | 'high';
export interface SuggestPrefs {
  foodStyle: FoodStylePref;
  budget: BudgetPref;
}

function parsePrefs(raw: unknown): SuggestPrefs {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const foodStyle = ['any', 'local', 'vegetarian', 'vegan', 'street', 'fine'].includes(String(obj.foodStyle))
    ? (obj.foodStyle as FoodStylePref)
    : 'any';
  const budget = ['any', 'low', 'mid', 'high'].includes(String(obj.budget)) ? (obj.budget as BudgetPref) : 'any';
  return { foodStyle, budget };
}

const MEAT_WORDS = ['carne', 'manzo', 'maiale', 'pollo', 'agnello', 'pesce', 'prosciutto', 'salame', 'salsiccia', 'ham', 'beef', 'pork', 'chicken', 'lamb', 'fish', 'salmon', 'tuna', 'meat', 'steak', 'bacon', 'duck', 'seafood', 'polpo', 'frutti di mare', 'stoccafisso', 'baccalà', 'trippa', 'anatra', 'coniglio', 'grill', 'griglia', 'steakhouse', 'trattoria'];
const VEG_WORDS = ['vegetarian', 'vegan', 'veg', 'vegetariano', 'vegano', 'insalata', 'salad', 'verdure', 'vegetables', 'pasta', 'pizza', 'risotto', 'formaggio', 'cheese', 'mozzarella', 'funghi', 'mushroom', 'legumi', 'zuppa', 'minestra', 'frutta', 'gelato'];
const STREET_KINDS = new Set(['fast_food', 'cafe', 'bakery', 'ice_cream', 'food_court']);

/**
 * Applica le preferenze dell'utente (F10) ai suggerimenti: stile di cucina e fascia di budget.
 * Filtra quando i dati lo consentono, altrimenti riordina i risultati più adatti per primi
 * senza svuotare la lista (meglio un'alternativa in più che zero suggerimenti).
 */
export function applyFoodPrefs(
  dishes: TextSuggestion[],
  places: PlaceSuggestion[],
  prefs: SuggestPrefs,
): { dishes: TextSuggestion[]; places: PlaceSuggestion[] } {
  if (prefs.foodStyle === 'any' && prefs.budget === 'any') return { dishes, places };

  let outDishes = dishes;
  if (prefs.foodStyle === 'vegetarian' || prefs.foodStyle === 'vegan') {
    const veg = dishes.filter((d) => {
      const text = `${d.name} ${d.description}`.toLocaleLowerCase('it-IT');
      const vegFriendly = VEG_WORDS.some((w) => text.includes(w)) || (prefs.foodStyle === 'vegan' && /vegan|verdure|legumi|insalata/.test(text));
      return vegFriendly && !MEAT_WORDS.some((w) => text.includes(w));
    });
    if (veg.length >= 1) outDishes = veg;
  }
  if (prefs.budget === 'low') {
    const cheap = outDishes.filter((d) => d.priceLevel === undefined || d.priceLevel <= 1);
    if (cheap.length >= 1) outDishes = cheap;
  } else if (prefs.budget === 'mid') {
    const mid = outDishes.filter((d) => d.priceLevel === undefined || d.priceLevel === 2);
    if (mid.length >= 1) outDishes = mid;
  } else if (prefs.budget === 'high') {
    const high = outDishes.filter((d) => (d.priceLevel ?? 2) >= 2);
    if (high.length >= 1) outDishes = high;
  }

  const matchesStyle = (p: PlaceSuggestion): boolean => {
    const kind = p.kind.toLowerCase();
    const cuisine = (p.cuisine ?? '').toLowerCase();
    switch (prefs.foodStyle) {
      case 'vegetarian':
        return /veg|mediterr|italian|indian|middle_east|lebanese|asian|thai|chinese|japanese|pizza|salad/.test(cuisine) || ['cafe', 'ice_cream', 'bakery'].includes(kind);
      case 'vegan':
        return /vegan|vegetarian/.test(cuisine) || /veg/.test(cuisine);
      case 'street':
        return STREET_KINDS.has(kind);
      case 'fine':
        return kind === 'restaurant' && (p.priceLevel ?? 2) >= 2;
      case 'local':
        return kind === 'restaurant' && !/fast_food|american|burger|kebab/.test(cuisine);
      default:
        return true;
    }
  };
  let outPlaces = places;
  const byBudget = (p: PlaceSuggestion): boolean => {
    if (prefs.budget === 'low') return p.priceLevel === undefined || p.priceLevel <= 1;
    if (prefs.budget === 'mid') return p.priceLevel === undefined || p.priceLevel === 2;
    if (prefs.budget === 'high') return (p.priceLevel ?? 2) >= 2;
    return true;
  };
  if (prefs.foodStyle !== 'any' || prefs.budget !== 'any') {
    const good = places.filter((p) => matchesStyle(p) && byBudget(p));
    const rest = places.filter((p) => !(matchesStyle(p) && byBudget(p)));
    // Filtra se c'è almeno un risultato adatto; altrimenti restituisce tutti i locali
    // (es. in una città senza locali etichettati vegani) per non lasciare la lista vuota.
    if (good.length >= 1) outPlaces = good;
    else if (rest.length > 0) outPlaces = rest;
  }
  return { dishes: outDishes, places: outPlaces };
}

const SUGGEST_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OVERPASS_TTL_MS = 24 * 60 * 60 * 1000;
const EMPTY_TTL_MS = 5 * 60 * 1000;
const WIKI_TIMEOUT_MS = 10000;
const OVERPASS_TIMEOUT_MS = 20000;

function fetchOf(deps: GeoDeps): ProviderFetch {
  return deps.fetchImpl ?? ((input, init) => fetch(input, init));
}

const fallbackCache = createJsonCache();

function cacheOf(deps: GeoDeps): JsonCache {
  return deps.cache ?? fallbackCache;
}

function nowOf(deps: GeoDeps): number {
  return deps.now ? deps.now() : Date.now();
}

function userAgentOf(config: ServerConfig): string {
  return config.geoUserAgent ?? DEFAULT_GEO_USER_AGENT;
}

// --- Wikivoyage ---

function cleanWikiLine(line: string): string {
  let text = line.replace(/^\*+\s*/, '');
  text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '').replace(/<ref[^>]*\/>/gi, '');
  text = text.replace(/\{\{[^{}]*\}\}/g, '');
  text = text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
  text = text.replace(/\[(https?:\/\/\S+)\s+([^\]]*)\]/g, '$2');
  text = text.replace(/'''?/g, '');
  text = text.replace(/<[^>]+>/g, '');
  text = text.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return text;
}

function splitWikiEntry(text: string): TextSuggestion {
  for (const sep of [' — ', ' – ', ' - ']) {
    const idx = text.indexOf(sep);
    if (idx > 2 && idx < 90) {
      const name = text.slice(0, idx).trim().replace(/[.,:;]$/, '');
      const description = text.slice(idx + sep.length).trim();
      if (name && description) return { name: name.slice(0, 90), description: description.slice(0, 260) };
    }
  }
  const words = text.split(' ');
  if (words.length <= 10) return { name: text.slice(0, 90), description: '' };
  return { name: words.slice(0, 6).join(' ').slice(0, 90), description: text.slice(0, 260) };
}

const FOOD_HEADING = /(^|\s)(eat|eating|mangiare|dove mangiare|cucina|specialit|gastronomia|food)/i;
const SLEEP_HEADING = /(^|\s)(sleep|sleeping|dormire|dove dormire|alloggi|pernott|where to stay|accommodation)/i;

function nameFromParagraph(text: string): string {
  const linkInQuotes = /["“«]\s*\[https?:\/\/\S+\s+([^\]]{2,60})\]/i.exec(text);
  if (linkInQuotes) return linkInQuotes[1].trim().slice(0, 80);
  const bold = /'''([^']{2,60})'''/.exec(text);
  if (bold) return bold[1].trim().slice(0, 80);
  const link = /\[\[(?:[^\]|]*\|)?([^\]|]{2,60})\]\]/.exec(text);
  if (link) return link[1].trim().slice(0, 80);
  const quoted = /["“«]([^"”»]{2,60})["”»]/.exec(text);
  if (quoted) return quoted[1].trim().slice(0, 80);
  const firstSentence = text.split(/[.!?]\s/)[0] ?? text;
  let words = firstSentence.split(' ').slice(0, 6);
  // Evita di chiudere il titolo con una parola di collegamento dopo una virgola ("… famigliari, vi").
  if (words.length > 2 && /[,;:]$/.test(words[words.length - 2])) words = words.slice(0, -1);
  return words.join(' ').slice(0, 80).replace(/[,;:.]$/, '');
}

/** Voci da template di elenco Wikivoyage: {{eat|nome=...|descrizione=...}} / {{sleep|name=...|content=...}}. */
function extractTemplateEntries(text: string, kind: 'food' | 'stays'): TextSuggestion[] {
  const out: TextSuggestion[] = [];
  const names = kind === 'food' ? ['eat', 'listing-eat'] : ['sleep', 'listing-sleep'];
  const re = new RegExp(`\\{\\{(${names.join('|')})\\b([\\s\\S]*?)\\}\\}`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const params = new Map<string, string>();
    for (const part of match[2].split('|')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      params.set(part.slice(0, eq).trim().toLowerCase(), part.slice(eq + 1).trim());
    }
    const name = cleanWikiLine(params.get('name') ?? params.get('nome') ?? '');
    const description = cleanWikiLine(params.get('content') ?? params.get('descrizione') ?? params.get('description') ?? '');
    if (name) out.push({ name: name.slice(0, 90), description: description.slice(0, 260) });
  }
  return out;
}

/** Paragrafi di prosa (sezioni Wikivoyage senza elenchi puntati). */
function extractParagraphEntries(lines: string[]): TextSuggestion[] {
  const paragraphs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (!current.length) return;
    const text = cleanWikiLine(current.join(' '));
    current = [];
    if (text.length >= 50) paragraphs.push(text);
  };
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (/^(\*|#|\{\||\[\[(File|Immagine|Image):|\{\{)/i.test(trimmed) || /^=+.*=+$/.test(trimmed)) {
      flush();
      continue;
    }
    current.push(trimmed);
  }
  flush();
  return paragraphs.map((text) => ({
    name: nameFromParagraph(text),
    description: text.slice(0, 260),
  }));
}

/**
 * Estrae le proposte dalla sezione indicata di un wikitext (heading di livello 2-6):
 * elenchi puntati, template {{eat}}/{{sleep}} e, se non bastano, paragrafi di prosa.
 * I commenti HTML (<!-- ... -->) vengono ignorati.
 */
export function extractWikiSectionEntries(wikitext: string, kind: 'food' | 'stays', max = 6): TextSuggestion[] {
  const pattern = kind === 'food' ? FOOD_HEADING : SLEEP_HEADING;
  const lines = wikitext.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
  const headingRe = /^(={2,6})\s*(.+?)\s*\1\s*$/;
  const entries: TextSuggestion[] = [];
  const seen = new Set<string>();
  const push = (entry: TextSuggestion) => {
    const key = entry.name.toLocaleLowerCase('it-IT');
    if (!key || seen.has(key)) return;
    seen.add(key);
    entries.push(entry);
  };
  let index = 0;
  while (index < lines.length && entries.length < max) {
    const match = headingRe.exec(lines[index]);
    if (!match) {
      index += 1;
      continue;
    }
    const level = match[1].length;
    const title = match[2].replace(/<[^>]+>/g, '').trim();
    if (!pattern.test(title)) {
      index += 1;
      continue;
    }
    const sectionLines: string[] = [];
    let cursor = index + 1;
    while (cursor < lines.length) {
      const next = headingRe.exec(lines[cursor]);
      if (next && next[1].length <= level) break;
      sectionLines.push(lines[cursor]);
      cursor += 1;
    }
    // 1. Elenchi puntati
    for (const raw of sectionLines) {
      if (entries.length >= max) break;
      if (!/^\*\s+/.test(raw)) continue;
      const cleaned = cleanWikiLine(raw);
      if (cleaned.length < 12 || /^(see also|vedi anche|external links|collegamenti esterni)/i.test(cleaned)) continue;
      push(splitWikiEntry(cleaned));
    }
    // 2. Template di elenco
    if (entries.length < max) {
      for (const entry of extractTemplateEntries(sectionLines.join('\n'), kind)) {
        if (entries.length >= max) break;
        push(entry);
      }
    }
    // 3. Prosa (solo se la sezione non aveva elenchi)
    if (entries.length === 0) {
      for (const entry of extractParagraphEntries(sectionLines)) {
        if (entries.length >= max) break;
        push(entry);
      }
    }
    index = cursor;
  }
  return entries;
}

async function fetchWikivoyageEntries(
  config: ServerConfig,
  destination: string,
  locale: Locale,
  kind: 'food' | 'stays',
  deps: GeoDeps,
): Promise<TextSuggestion[] | null> {
  const cache = cacheOf(deps);
  const key = `wikivoyage:v2:${kind}:${locale}:${destination.toLocaleLowerCase('it-IT')}`;
  const cached = deps.fresh ? undefined : cache.get<TextSuggestion[]>(key);
  if (cached) return cached;
  const wikiUrl =
    locale === 'en'
      ? config.wikivoyageUrlEn ?? DEFAULT_WIKIVOYAGE_URL_EN
      : config.wikivoyageUrlIt ?? DEFAULT_WIKIVOYAGE_URL_IT;
  const fetchImpl = fetchOf(deps);
  const headers = { 'User-Agent': userAgentOf(config), Accept: 'application/json' };
  try {
    const searchUrl = `${wikiUrl}?action=query&list=search&srsearch=${encodeURIComponent(destination)}&srlimit=1&format=json&formatversion=2`;
    const searchRes = await fetchImpl(searchUrl, { method: 'GET', headers, signal: AbortSignal.timeout(WIKI_TIMEOUT_MS) });
    if (!searchRes.ok) return null;
    const searchData = (await searchRes.json()) as { query?: { search?: { title?: unknown }[] } };
    const title = searchData.query?.search?.[0]?.title;
    if (typeof title !== 'string' || !title) return [];
    const parseUrl = `${wikiUrl}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
    const parseRes = await fetchImpl(parseUrl, { method: 'GET', headers, signal: AbortSignal.timeout(WIKI_TIMEOUT_MS) });
    if (!parseRes.ok) return null;
    const parseData = (await parseRes.json()) as { parse?: { wikitext?: unknown } };
    const wikitext = parseData.parse?.wikitext;
    if (typeof wikitext !== 'string') return [];
    const entries = extractWikiSectionEntries(wikitext, kind, 6);
    if (entries.length) cache.set(key, entries, SUGGEST_TTL_MS);
    return entries;
  } catch {
    return null;
  }
}

// --- Overpass (POI OpenStreetMap) ---

let overpassChain: Promise<void> = Promise.resolve();
let lastOverpassAt = 0;

async function throttledOverpass(fetchImpl: ProviderFetch, url: string, init: RequestInit): Promise<Response> {
  let release!: () => void;
  const previous = overpassChain;
  overpassChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const wait = lastOverpassAt + 1200 - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastOverpassAt = Date.now();
    return await fetchImpl(url, init);
  } finally {
    release();
  }
}

function normalizePriceLevel(raw: unknown): 1 | 2 | 3 | undefined {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number.parseInt(raw, 10) : NaN;
  if (n === 1 || n === 2 || n === 3) return n;
  return undefined;
}

/** Fascia di prezzo stimata per un locale dal tipo OSM (nessun prezzo reale disponibile gratuitamente). */
function foodPriceLevel(amenity: string): 1 | 2 | 3 {
  if (amenity === 'fast_food' || amenity === 'ice_cream' || amenity === 'cafe') return 1;
  return 2;
}

/** Fascia di prezzo stimata per una struttura ricettiva da tipo e stelle OSM. */
function stayPriceLevel(tourism: string, stars: number | undefined): 1 | 2 | 3 {
  if (tourism === 'hostel' || tourism === 'camp_site') return 1;
  if (tourism === 'hotel' && stars !== undefined && stars >= 4) return 3;
  return 2;
}

type OsmKind = 'food' | 'stays';

const OSM_FILTERS: Record<OsmKind, { query: string; cache: string }> = {
  food: {
    query: '["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream)$"]["name"]',
    cache: 'food',
  },
  stays: {
    query: '["tourism"~"^(hotel|guest_house|hostel|apartment|camp_site|motel|chalet)$"]["name"]',
    cache: 'stays',
  },
};

/** Specchi pubblici di Overpass usati come fallback se l'endpoint principale non risponde. */
const OVERPASS_MIRRORS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const OVERPASS_ATTEMPT_TIMEOUT_MS = 8000;

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function parseOsmElements(
  elements: unknown[],
  osmKind: OsmKind,
  center: { lat: number; lng: number },
): PlaceSuggestion[] {
  const places: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  for (const raw of elements) {
    if (typeof raw !== 'object' || raw === null) continue;
    const el = raw as { lat?: unknown; lon?: unknown; center?: { lat?: unknown; lon?: unknown }; tags?: Record<string, unknown> };
    const lat = Number(el.lat ?? el.center?.lat);
    const lng = Number(el.lon ?? el.center?.lon);
    const tags = el.tags ?? {};
    const name = typeof tags.name === 'string' ? tags.name.trim().slice(0, 120) : '';
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const dedupe = `${name.toLocaleLowerCase('it-IT')}:${lat.toFixed(4)}:${lng.toFixed(4)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const street = typeof tags['addr:street'] === 'string' ? tags['addr:street'] : '';
    const number = typeof tags['addr:housenumber'] === 'string' ? tags['addr:housenumber'] : '';
    const address = [street, number].filter(Boolean).join(' ').trim();
    const starsRaw = Number(tags.stars);
    const stars = osmKind === 'stays' && Number.isFinite(starsRaw) && starsRaw >= 1 && starsRaw <= 5 ? starsRaw : undefined;
    const kindValue = osmKind === 'food' ? tags.amenity : tags.tourism;
    const kind = typeof kindValue === 'string' && kindValue ? kindValue : osmKind === 'food' ? 'restaurant' : 'hotel';
    places.push({
      name,
      kind,
      ...(osmKind === 'food' && typeof tags.cuisine === 'string' && tags.cuisine.trim() ? { cuisine: tags.cuisine.trim().slice(0, 80) } : {}),
      ...(address ? { address: address.slice(0, 160) } : {}),
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      priceLevel: osmKind === 'food' ? foodPriceLevel(kind) : stayPriceLevel(kind, stars),
      ...(stars !== undefined ? { rating: stars } : {}),
    });
  }
  places.sort((a, b) => haversineMeters(center, a) - haversineMeters(center, b));
  return places.slice(0, 12);
}

async function fetchOsmPlaces(
  config: ServerConfig,
  center: { lat: number; lng: number },
  radiusMeters: number,
  osmKind: OsmKind,
  deps: GeoDeps,
): Promise<PlaceSuggestion[] | null> {
  const cache = cacheOf(deps);
  const filter = OSM_FILTERS[osmKind];
  const key = `overpass:v3:${filter.cache}:${center.lat.toFixed(3)}:${center.lng.toFixed(3)}:${radiusMeters}`;
  const cached = deps.fresh ? undefined : cache.get<PlaceSuggestion[]>(key);
  if (cached) return cached;
  const around = `around:${Math.round(radiusMeters)},${center.lat.toFixed(6)},${center.lng.toFixed(6)}`;
  const query = `[out:json][timeout:20];(node${filter.query}(${around});way${filter.query}(${around}););out center tags 100;`;
  // Endpoint principale (configurabile con OVERPASS_URL) + specchi di riserva: se il primo
  // fallisce o risponde vuoto (es. rate limit da IP di datacenter) si prova il successivo.
  const endpoints = [config.overpassUrl ?? DEFAULT_OVERPASS_URL, ...OVERPASS_MIRRORS].filter(
    (url, index, all) => all.indexOf(url) === index,
  );
  const fetchImpl = fetchOf(deps);
  for (const endpoint of endpoints) {
    try {
      const res = await throttledOverpass(fetchImpl, endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': userAgentOf(config),
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(OVERPASS_ATTEMPT_TIMEOUT_MS),
      });
      if (!res.ok) {
        console.warn(`[overpass] ${hostOf(endpoint)} ? HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { elements?: unknown[] };
      const limited = parseOsmElements(Array.isArray(data.elements) ? data.elements : [], osmKind, center);
      if (limited.length > 0) {
        cache.set(key, limited, OVERPASS_TTL_MS);
        return limited;
      }
      console.warn(`[overpass] ${hostOf(endpoint)} ? 0 elementi`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'errore';
      console.warn(`[overpass] ${hostOf(endpoint)} ? ${message.slice(0, 120)}`);
    }
  }
  return null;
}

// --- AI (opzionale) ---

function asTextSuggestions(raw: unknown, property: 'dishes' | 'areas', max = 6): TextSuggestion[] | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const list = (raw as Record<string, unknown>)[property];
  if (!Array.isArray(list)) return null;
  const out: TextSuggestion[] = [];
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === 'string' ? e.name.trim().slice(0, 90) : '';
    const description = typeof e.description === 'string' ? e.description.trim().slice(0, 260) : '';
    if (!name) continue;
    const priceLevel = normalizePriceLevel(e.priceLevel);
    out.push({ name, description, ...(priceLevel ? { priceLevel } : {}) });
    if (out.length >= max) break;
  }
  return out.length ? out : null;
}

async function aiDishes(config: ServerConfig, destination: string, locale: Locale, deps: GeoDeps): Promise<TextSuggestion[] | null> {
  const en = locale === 'en';
  const system = en
    ? 'You are a local food guide. Reply ONLY with valid JSON, no extra text.'
    : 'Sei una guida gastronomica locale. Rispondi SOLO con JSON valido, senza altro testo.';
  const user = en
    ? `List 6 typical dishes or food specialties of ${destination}. For each give a short name, one sentence describing what it is, and priceLevel (1 = cheap, 2 = average, 3 = expensive). Do not invent prices or addresses. JSON format: {"dishes":[{"name":"...","description":"...","priceLevel":2}]}`
    : `Elenca 6 piatti o specialità tipiche di ${destination}. Per ognuno un nome breve, una frase che spiega cosa è e priceLevel (1 = economico, 2 = medio, 3 = costoso). Non inventare prezzi né indirizzi. Formato JSON: {"dishes":[{"name":"...","description":"...","priceLevel":2}]}`;
  const raw = await callAiJson(config, fetchOf(deps), system, user);
  return asTextSuggestions(raw, 'dishes', 6);
}

async function aiAreas(config: ServerConfig, destination: string, locale: Locale, deps: GeoDeps): Promise<TextSuggestion[] | null> {
  const en = locale === 'en';
  const system = en
    ? 'You are a travel guide. Reply ONLY with valid JSON, no extra text.'
    : 'Sei una guida di viaggio. Rispondi SOLO con JSON valido, senza altro testo.';
  const user = en
    ? `Suggest 4 neighbourhoods or areas where to stay in ${destination}. For each give the area name, one sentence on who it suits and why, and priceLevel (1 = budget, 2 = mid-range, 3 = upscale). Do not invent prices or specific hotels. JSON format: {"areas":[{"name":"...","description":"...","priceLevel":2}]}`
    : `Suggerisci 4 zone o quartieri dove dormire a ${destination}. Per ognuna il nome della zona, una frase su chi è adatta e perché e priceLevel (1 = economica, 2 = media, 3 = alta). Non inventare prezzi né hotel specifici. Formato JSON: {"areas":[{"name":"...","description":"...","priceLevel":2}]}`;
  const raw = await callAiJson(config, fetchOf(deps), system, user);
  return asTextSuggestions(raw, 'areas', 4);
}

// --- Handler HTTP ---

function validateDestination(raw: unknown, locale: Locale): string {
  if (typeof raw !== 'object' || raw === null) {
    throw new RequestError(locale === 'en' ? 'Invalid request body.' : 'Corpo della richiesta non valido.', 400, 'bad_request');
  }
  const body = raw as Record<string, unknown>;
  const destination = typeof body.destination === 'string' ? body.destination.trim().slice(0, 120) : '';
  if (destination.length < 2) {
    throw new RequestError(
      locale === 'en'
        ? 'Add a destination to the trip to get suggestions.'
        : 'Aggiungi una destinazione al viaggio per ricevere i suggerimenti.',
      400,
      'missing_destination',
    );
  }
  return destination;
}

export async function handleSuggestFood(config: ServerConfig, rawBody: unknown, deps: GeoDeps = {}): Promise<FoodSuggestResponse> {
  const bodyLocale = normalizeLocale(typeof rawBody === 'object' && rawBody !== null ? (rawBody as Record<string, unknown>).locale : undefined);
  const destination = validateDestination(rawBody, bodyLocale);
  const body = rawBody as Record<string, unknown>;
  const locale = normalizeLocale(body.locale);
  const refresh = body.refresh === true;
  const base = sanitizeGeo(body.base);
  const prefs = parsePrefs(body.prefs);
  const cache = cacheOf(deps);
  const baseKey = base ? `${base.lat.toFixed(3)},${base.lng.toFixed(3)}` : 'center';
  const key = `suggest:food:v3:${locale}:${destination.toLocaleLowerCase('it-IT')}:${baseKey}:${prefs.foodStyle}:${prefs.budget}`;
  if (!refresh) {
    const cached = cache.get<FoodSuggestResponse>(key);
    if (cached) return cached;
  }

  const subDeps: GeoDeps = refresh ? { ...deps, fresh: true } : deps;
  const center = await geocodeDestination(config, destination, locale, subDeps);
  let dishes: TextSuggestion[] = [];
  let dishSource: FoodSuggestResponse['sources']['dishes'] = 'none';
  if (aiAvailable(config)) {
    const ai = await aiDishes(config, destination, locale, subDeps);
    if (ai) {
      dishes = ai;
      dishSource = 'ai';
    }
  }
  if (!dishes.length) {
    const wiki = await fetchWikivoyageEntries(config, destination, locale, 'food', subDeps);
    if (wiki && wiki.length) {
      dishes = wiki;
      dishSource = 'wikivoyage';
    }
  }

  let places: PlaceSuggestion[] = [];
  const anchor = base ? { lat: base.lat, lng: base.lng } : center ? { lat: center.lat, lng: center.lng } : null;
  if (anchor) {
    const osm = await fetchOsmPlaces(config, anchor, base ? 2000 : 2500, 'food', subDeps);
    if (osm && osm.length) places = osm;
  }
  if (prefs.foodStyle !== 'any' || prefs.budget !== 'any') {
    const filtered = applyFoodPrefs(dishes, places, prefs);
    dishes = filtered.dishes;
    places = filtered.places;
  }

  const response: FoodSuggestResponse = {
    destination,
    locale,
    center: center ? { lat: center.lat, lng: center.lng, ...(center.label ? { label: center.label } : {}) } : null,
    dishes,
    places,
    generatedAt: new Date(nowOf(deps)).toISOString(),
    sources: { dishes: dishSource, places: places.length ? 'osm' : 'none' },
    ai: aiAvailable(config),
  };
  cache.set(key, response, dishes.length || places.length ? SUGGEST_TTL_MS : EMPTY_TTL_MS);
  return response;
}

export async function handleSuggestStays(config: ServerConfig, rawBody: unknown, deps: GeoDeps = {}): Promise<StaysSuggestResponse> {
  const bodyLocale = normalizeLocale(typeof rawBody === 'object' && rawBody !== null ? (rawBody as Record<string, unknown>).locale : undefined);
  const destination = validateDestination(rawBody, bodyLocale);
  const body = rawBody as Record<string, unknown>;
  const locale = normalizeLocale(body.locale);
  const refresh = body.refresh === true;
  const cache = cacheOf(deps);
  const key = `suggest:stays:v2:${locale}:${destination.toLocaleLowerCase('it-IT')}`;
  if (!refresh) {
    const cached = cache.get<StaysSuggestResponse>(key);
    if (cached) return cached;
  }

  const subDeps: GeoDeps = refresh ? { ...deps, fresh: true } : deps;
  let areas: TextSuggestion[] = [];
  let areaSource: StaysSuggestResponse['sources']['areas'] = 'none';
  if (aiAvailable(config)) {
    const ai = await aiAreas(config, destination, locale, subDeps);
    if (ai) {
      areas = ai;
      areaSource = 'ai';
    }
  }
  if (!areas.length) {
    const wiki = await fetchWikivoyageEntries(config, destination, locale, 'stays', subDeps);
    if (wiki && wiki.length) {
      areas = wiki;
      areaSource = 'wikivoyage';
    }
  }

  const center = await geocodeDestination(config, destination, locale, subDeps);
  let places: PlaceSuggestion[] = [];
  if (center) {
    const osm = await fetchOsmPlaces(config, { lat: center.lat, lng: center.lng }, 3000, 'stays', subDeps);
    if (osm && osm.length) places = osm;
  }

  const response: StaysSuggestResponse = {
    destination,
    locale,
    center: center ? { lat: center.lat, lng: center.lng, ...(center.label ? { label: center.label } : {}) } : null,
    areas,
    places,
    generatedAt: new Date(nowOf(deps)).toISOString(),
    sources: { areas: areaSource, places: places.length ? 'osm' : 'none' },
    ai: aiAvailable(config),
  };
  cache.set(key, response, areas.length || places.length ? SUGGEST_TTL_MS : EMPTY_TTL_MS);
  return response;
}
