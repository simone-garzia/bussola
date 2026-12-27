import { isValidISODate, normalizeLocale, type Locale } from '@bussola/core';

import type { ProviderFetch } from './ai';
import { RequestError } from './chat';
import { DEFAULT_GEO_USER_AGENT, type ServerConfig } from './config';
import { callAiJson } from './llm';
import { recognizeImageText } from './ocr';
import { extractPdfText } from './pdf';

/**
 * Import di una prenotazione da PDF, link o testo incollato.
 * - PDF: estrazione testo con pdfjs-dist, poi AI (se configurata) o euristiche;
 * - link: scarica la pagina (solo http/https pubblici) e ne estrae il testo;
 * - testo: usato così com'è.
 * Restituisce campi precompilati da mostrare all'utente, che conferma sempre.
 */

export interface BookingImportDeps {
  fetchImpl?: ProviderFetch;
  /** Iniettabile nei test per evitare pdfjs-dist. */
  extractPdf?: (data: Uint8Array) => Promise<string>;
  /** OCR di foto/screenshot (iniettabile nei test per evitare tesseract.js). */
  extractImage?: (data: Uint8Array, mimeType: string, locale: Locale) => Promise<string>;
}

export interface BookingImportResponse {
  title: string;
  fields: Record<string, string>;
  source: 'ai' | 'heuristic';
  textPreview: string;
}

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 12000;
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/gif', 'image/tiff'];

/** Riconosce il formato immagine dai primi byte (magic number), indipendentemente dal MIME dichiarato. */
export function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  const head = buffer.subarray(0, 12);
  const hex = head.subarray(0, 4).toString('hex');
  if (hex.startsWith('89504e47')) return 'image/png';
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (head.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (head.subarray(0, 2).toString('ascii') === 'BM') return 'image/bmp';
  if (head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (hex === '49492a00' || hex === '4d4d002a') return 'image/tiff';
  return null;
}
const URL_TIMEOUT_MS = 8000;
const ALLOWED_FIELDS = ['place', 'type', 'address', 'date', 'time', 'price', 'confirmation', 'link'] as const;

function msg(locale: Locale, key: 'badRequest' | 'missingSource' | 'pdfNoText' | 'pdfInvalid' | 'urlNotAllowed' | 'urlUnreachable' | 'tooLarge' | 'imageTooLarge' | 'imageInvalid' | 'imageNoText'): string {
  const table = {
    badRequest: { it: 'Corpo della richiesta non valido.', en: 'Invalid request body.' },
    missingSource: {
      it: 'Allega un PDF, incolla un testo o indica un link da importare.',
      en: 'Attach a PDF, paste some text or provide a link to import.',
    },
    pdfNoText: {
      it: 'Il PDF non contiene testo selezionabile (potrebbe essere una scansione). Compila i campi a mano e allega comunque il file.',
      en: 'The PDF has no selectable text (it may be a scan). Fill in the fields manually and attach the file anyway.',
    },
    pdfInvalid: {
      it: 'Non riesco a leggere questo PDF. Controlla che non sia danneggiato o protetto da password.',
      en: 'I cannot read this PDF. Check that it is not damaged or password-protected.',
    },
    urlNotAllowed: {
      it: 'Link non consentito: usa un indirizzo pubblico http o https.',
      en: 'Link not allowed: use a public http or https address.',
    },
    urlUnreachable: {
      it: 'Non riesco a scaricare la pagina del link. Apri il link nel browser e incolla il testo della prenotazione.',
      en: 'I cannot download the link page. Open the link in your browser and paste the booking text.',
    },
    tooLarge: {
      it: 'Il PDF è troppo grande per l’import automatico (massimo 10 MB). Allega il file e compila i campi a mano.',
      en: 'The PDF is too large for automatic import (max 10 MB). Attach the file and fill in the fields manually.',
    },
    imageTooLarge: {
      it: 'La foto è troppo grande per l’import automatico (massimo 8 MB). Usa una foto più piccola o incolla il testo.',
      en: 'The photo is too large for automatic import (max 8 MB). Use a smaller photo or paste the text.',
    },
    imageInvalid: {
      it: 'Non riesco a leggere questa immagine. Prova con una foto JPG o PNG, oppure incolla il testo.',
      en: 'I cannot read this image. Try a JPG or PNG photo, or paste the text.',
    },
    imageNoText: {
      it: 'Non ho trovato testo leggibile nella foto (OCR). Scatta una foto più nitida e luminosa, oppure incolla il testo della prenotazione.',
      en: 'No readable text found in the photo (OCR). Take a sharper, brighter photo or paste the booking text.',
    },
  } as const;
  return table[key][locale];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// --- Euristiche senza AI ---

const IT_MONTHS: Record<string, number> = {
  gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6,
  luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
};
const EN_MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function validYmd(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${year}-${pad2(month)}-${pad2(day)}`;
  if (!isValidISODate(iso)) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) return null;
  return iso;
}

/** Cerca una data nel testo: ISO, gg/mm/aaaa, «16 gennaio 2027», «January 16, 2027». */
export function extractDateHeuristic(text: string): string | null {
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) {
    const date = validYmd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (date) return date;
  }
  const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/.exec(text);
  if (numeric) {
    const a = Number(numeric[1]);
    const b = Number(numeric[2]);
    const year = Number(numeric[3]);
    // Formato italiano gg/mm/aaaa; se il secondo numero è > 12 è mese/giorno (stile USA).
    const day = a <= 12 && b > 12 ? b : a;
    const month = a <= 12 && b > 12 ? a : b;
    const date = validYmd(year, month, day);
    if (date) return date;
  }
  const lower = text.toLocaleLowerCase('it-IT');
  const named = /\b(\d{1,2})[\s.]+([a-zàèéìòù]+)[\s,]+(20\d{2})\b/.exec(lower);
  if (named) {
    const month = IT_MONTHS[named[2]] ?? EN_MONTHS[named[2]];
    if (month) {
      const date = validYmd(Number(named[3]), month, Number(named[1]));
      if (date) return date;
    }
  }
  const namedEn = /\b([a-z]+)[\s.]+(\d{1,2})[,\s]+(20\d{2})\b/.exec(lower);
  if (namedEn) {
    const month = EN_MONTHS[namedEn[1]];
    if (month) {
      const date = validYmd(Number(namedEn[3]), month, Number(namedEn[2]));
      if (date) return date;
    }
  }
  return null;
}

export function extractTimeHeuristic(text: string): string | null {
  const match = /(?:^|[\s,;])(?:ore|alle|h|at|ora)?\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/.exec(text);
  if (!match) return null;
  return `${pad2(Number(match[1]))}:${match[2]}`;
}

export function extractConfirmationHeuristic(text: string): string | null {
  // Con separatore esplicito (: o #) il codice può essere anche solo di lettere (es. DEMO-LOUVRE).
  const strong = /(?:codice(?:\s+di)?\s+prenotazione|booking\s+(?:code|reference|ref)|confirmation(?:\s+(?:code|number))?|order\s*(?:number|no\.?)?|codice|prenotazione|pnr|riferimento|rif\.?)\s*[:#]\s*(?=[A-Z0-9-]{4,20}\b)(?=[A-Z0-9-]*(?:\d|-))([A-Z0-9][A-Z0-9-]{3,19})/i.exec(text);
  if (strong) return strong[1].toUpperCase();
  // Senza separatore accettiamo solo etichette esplicite e codici con almeno una cifra o un trattino.
  const loose = /(?:codice(?:\s+di)?\s+prenotazione|booking\s+(?:code|reference|ref)|confirmation(?:\s+(?:code|number))?|pnr|riferimento)\s+(?=[A-Z0-9-]{4,20}\b)(?=[A-Z0-9-]*(?:\d|-))([A-Z0-9][A-Z0-9-]{3,19})/i.exec(text);
  if (loose) return loose[1].toUpperCase();
  const token = /\b(?=[A-Z0-9-]{6,20}\b)(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9-]+\b/.exec(text);
  return token ? token[0] : null;
}

export function extractLinkHeuristic(text: string): string | null {
  const match = /https?:\/\/[^\s<>"')]+/i.exec(text);
  if (!match) return null;
  return match[0].replace(/[.,;:]+$/, '');
}

function cleanTitleFromFilename(filename: string): string {
  const base = filename.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base.slice(0, 100);
}

/** Estrazione deterministica (nessuna AI): data, ora, codice, link, titolo dal nome file o prima riga. */
export function heuristicBookingExtract(text: string, filename?: string): BookingImportResponse {
  const fields: Record<string, string> = {};
  const date = extractDateHeuristic(text);
  if (date) fields.date = date;
  const time = extractTimeHeuristic(text);
  if (time) fields.time = time;
  const confirmation = extractConfirmationHeuristic(text);
  if (confirmation) fields.confirmation = confirmation;
  const link = extractLinkHeuristic(text);
  if (link) fields.link = link;

  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line.length >= 3);
  const firstLine = lines.find((line) => !/^(bussola|pagina|page)\b/i.test(line)) ?? '';
  let title = filename ? cleanTitleFromFilename(filename) : '';
  if (!title && firstLine) title = firstLine.slice(0, 90);
  if (!title) title = 'Prenotazione importata';

  const addressLine = lines.find((line) => /\b(indirizzo|address|via|viale|piazza|rue|avenue|boulevard|street|road|place)\b/i.test(line));
  if (addressLine && addressLine.length <= 160) fields.address = addressLine.replace(/^(indirizzo|address)\s*[:=-]?\s*/i, '');
  if (!fields.place && firstLine) fields.place = firstLine.slice(0, 100);

  return { title, fields, source: 'heuristic', textPreview: text.slice(0, 400) };
}

// --- Pulizia HTML per l'import da link ---

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '::1' || host === '0.0.0.0') return true;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254)) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchUrlText(config: ServerConfig, url: string, locale: Locale, deps: BookingImportDeps): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new RequestError(msg(locale, 'urlNotAllowed'), 400, 'url_not_allowed');
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || isPrivateHost(parsed.hostname)) {
    throw new RequestError(msg(locale, 'urlNotAllowed'), 400, 'url_not_allowed');
  }
  const fetchImpl = deps.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init));
  let html: string;
  try {
    const res = await fetchImpl(parsed.toString(), {
      method: 'GET',
      headers: { 'User-Agent': config.geoUserAgent ?? DEFAULT_GEO_USER_AGENT, Accept: 'text/html,application/xhtml+xml,text/plain' },
      signal: AbortSignal.timeout(URL_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = (await res.text()).slice(0, 300_000);
  } catch {
    throw new RequestError(msg(locale, 'urlUnreachable'), 502, 'url_unreachable');
  }
  return htmlToText(html).slice(0, 6000);
}

// --- AI ---

function sanitizeAiFields(raw: unknown): Record<string, string> {
  if (!isObject(raw)) return {};
  const out: Record<string, string> = {};
  for (const key of ALLOWED_FIELDS) {
    const value = raw[key];
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const text = String(value).trim();
    if (text) out[key] = text.slice(0, key === 'link' ? 500 : 200);
  }
  if (out.date && !isValidISODate(out.date)) delete out.date;
  if (out.time) {
    const match = /^(\d{1,2})[:.](\d{2})$/.exec(out.time);
    if (match && Number(match[1]) <= 23 && Number(match[2]) <= 59) out.time = `${pad2(Number(match[1]))}:${match[2]}`;
    else delete out.time;
  }
  if (out.link && !/^https?:\/\//i.test(out.link)) delete out.link;
  return out;
}

async function aiBookingExtract(
  config: ServerConfig,
  text: string,
  filename: string | undefined,
  locale: Locale,
  deps: BookingImportDeps,
): Promise<BookingImportResponse | null> {
  const fetchImpl = deps.fetchImpl ?? ((input: string, init: RequestInit) => fetch(input, init));
  const en = locale === 'en';
  const system = en
    ? 'You extract booking or visit details from tickets, confirmations and travel documents. Reply ONLY with valid JSON, no extra text.'
    : 'Estrai i dati di una prenotazione o visita da biglietti, conferme e documenti di viaggio. Rispondi SOLO con JSON valido, senza altro testo.';
  const user = en
    ? `Document text${filename ? ` (file: ${filename})` : ''}:\n"""\n${text}\n"""\n\nExtract: title (booking or visit name, e.g. "Guided tour of the Louvre"), place (venue/attraction), type (museum, guided tour, event, train, flight…), address, date (YYYY-MM-DD), time (24h HH:MM), price, confirmation (booking code), link (URL). Use an empty string when a value is missing. Never invent data. JSON format: {"title":"...","place":"...","type":"...","address":"...","date":"...","time":"...","price":"...","confirmation":"...","link":"..."}`
    : `Testo del documento${filename ? ` (file: ${filename})` : ''}:\n"""\n${text}\n"""\n\nEstrai: title (nome della prenotazione o visita, es. "Visita guidata al Louvre"), place (luogo/attrazione), type (museo, visita guidata, evento, treno, volo…), address (indirizzo), date (YYYY-MM-DD), time (HH:MM 24h), price (prezzo), confirmation (codice prenotazione), link (URL). Se un dato manca usa stringa vuota. Non inventare dati. Formato JSON: {"title":"...","place":"...","type":"...","address":"...","date":"...","time":"...","price":"...","confirmation":"...","link":"..."}`;
  const raw = await callAiJson(config, fetchImpl, system, user);
  if (!isObject(raw)) return null;
  const fields = sanitizeAiFields(raw);
  const aiTitle = typeof raw.title === 'string' ? raw.title.trim().slice(0, 100) : '';
  const heuristic = heuristicBookingExtract(text, filename);
  const title = aiTitle || heuristic.title;
  const merged = { ...heuristic.fields, ...fields };
  return { title, fields: merged, source: 'ai', textPreview: text.slice(0, 400) };
}

// --- Handler HTTP ---

export async function handleBookingImport(
  config: ServerConfig,
  rawBody: unknown,
  deps: BookingImportDeps = {},
): Promise<BookingImportResponse> {
  const bodyLocale = normalizeLocale(isObject(rawBody) ? rawBody.locale : undefined);
  if (!isObject(rawBody)) throw new RequestError(msg(bodyLocale, 'badRequest'), 400, 'bad_request');
  const locale = normalizeLocale(rawBody.locale);
  const filename = typeof rawBody.filename === 'string' ? rawBody.filename.trim().slice(0, 160) : undefined;
  const pdfBase64 = typeof rawBody.pdfBase64 === 'string' ? rawBody.pdfBase64.trim() : '';
  const imageBase64 = typeof rawBody.imageBase64 === 'string' ? rawBody.imageBase64.trim() : '';
  const pastedText = typeof rawBody.text === 'string' ? rawBody.text.trim() : '';
  const url = typeof rawBody.url === 'string' ? rawBody.url.trim() : '';
  if (!pdfBase64 && !imageBase64 && !pastedText && !url) throw new RequestError(msg(locale, 'missingSource'), 400, 'missing_source');

  let text = '';
  if (imageBase64) {
    const declared = typeof rawBody.mimeType === 'string' ? rawBody.mimeType.toLowerCase().split(';')[0].trim() : '';
    const mimeType = IMAGE_MIME_TYPES.includes(declared) ? declared : 'image/jpeg';
    const cleaned = imageBase64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').replace(/\s+/g, '');
    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length === 0) throw new RequestError(msg(locale, 'imageInvalid'), 422, 'image_invalid');
    if (buffer.length > MAX_IMAGE_BYTES) throw new RequestError(msg(locale, 'imageTooLarge'), 413, 'image_too_large');
    // Se i byte non sono un'immagine supportata (es. file corrotto o testo travestito), meglio rifiutare subito.
    if (deps.extractImage === undefined) {
      const detected = detectImageMime(buffer);
      if (!detected) throw new RequestError(msg(locale, 'imageInvalid'), 422, 'image_invalid');
    }
    const extract = deps.extractImage ?? ((data: Uint8Array, mime: string, lang: Locale) => recognizeImageText(data, lang === 'en' ? 'en' : 'it'));
    try {
      text = await extract(new Uint8Array(buffer), mimeType, locale);
    } catch {
      throw new RequestError(msg(locale, 'imageInvalid'), 422, 'image_invalid');
    }
    if (!text.trim()) throw new RequestError(msg(locale, 'imageNoText'), 422, 'image_no_text');
  } else if (pdfBase64) {
    const cleaned = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length === 0) throw new RequestError(msg(locale, 'pdfInvalid'), 422, 'pdf_invalid');
    if (buffer.length > MAX_PDF_BYTES) throw new RequestError(msg(locale, 'tooLarge'), 413, 'pdf_too_large');
    try {
      text = await (deps.extractPdf ?? extractPdfText)(new Uint8Array(buffer));
    } catch {
      throw new RequestError(msg(locale, 'pdfInvalid'), 422, 'pdf_invalid');
    }
    if (!text.trim()) throw new RequestError(msg(locale, 'pdfNoText'), 422, 'pdf_no_text');
  } else if (url) {
    text = await fetchUrlText(config, url, locale, deps);
  } else {
    text = pastedText;
  }
  text = text.trim().slice(0, MAX_TEXT_CHARS);
  if (!text) throw new RequestError(msg(locale, 'missingSource'), 400, 'missing_source');

  const ai = await aiBookingExtract(config, text, filename, locale, deps);
  if (ai) return ai;
  return heuristicBookingExtract(text, filename);
}
