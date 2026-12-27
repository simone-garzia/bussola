import { isValidISODate } from './dates';
import { newId } from './ids';
import {
  COVER_COLORS,
  DEFAULT_COLOR,
  DEFAULT_EMOJI,
  SECTION_ORDER,
  SECTION_TEMPLATES,
  isDefaultSectionTitle,
} from './templates';
import type { Attachment, Expense, ExpenseCategory, GeoPoint, GeoSource, Item, ItemReminder, Section, SectionType, Trip } from './types';

const EXPENSE_CATEGORIES: ExpenseCategory[] = ['food', 'transport', 'lodging', 'activities', 'shopping', 'other'];

/** Normalizza le spese registrate: importi finiti positivi, categorie note, date ISO valide. */
export function sanitizeExpenses(raw: unknown, max = 500): Expense[] {
  if (!Array.isArray(raw)) return [];
  const out: Expense[] = [];
  for (const entry of raw) {
    if (out.length >= max) break;
    if (!isRecord(entry)) continue;
    const title = clampText(entry.title, 120).trim();
    const amount = typeof entry.amount === 'number' ? entry.amount : Number(entry.amount);
    if (!title || !Number.isFinite(amount) || amount <= 0) continue;
    const category = typeof entry.category === 'string' && (EXPENSE_CATEGORIES as string[]).includes(entry.category)
      ? (entry.category as ExpenseCategory)
      : 'other';
    const expense: Expense = {
      id: clampText(entry.id, 80).trim() || newId('exp'),
      title,
      amount: Math.round(amount * 100) / 100,
      category,
      createdAt: clampText(entry.createdAt, 40) || new Date().toISOString(),
    };
    if (typeof entry.date === 'string' && isValidISODate(entry.date)) expense.date = entry.date;
    const notes = clampText(entry.notes, 500).trim();
    if (notes) expense.notes = notes;
    out.push(expense);
  }
  return out;
}

/**
 * Funzioni di normalizzazione difensive: accettano dati sconosciuti
 * (storage, backup, richieste HTTP) e restituiscono modelli puliti.
 */

export function isSectionType(value: unknown): value is SectionType {
  return typeof value === 'string' && (SECTION_ORDER as string[]).includes(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clampText(value: unknown, max: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, max);
}

/**
 * Normalizza un link inserito dall'utente o dall'AI.
 * Aggiunge https:// se manca lo schema; consente solo http(s), mailto e tel.
 */
export function normalizeLink(raw: string): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return null;
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.hostname) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Pulisce i campi dinamici: solo stringhe non vuote, con limiti di numero e lunghezza. */
export function sanitizeFields(raw: unknown, maxKeys = 40, maxValueLength = 1000): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(raw)) return out;
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= maxKeys) break;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    const k = key.trim().slice(0, 60);
    if (!k) continue;
    const v = String(value).trim().slice(0, maxValueLength);
    if (!v) continue;
    out[k] = v;
    count += 1;
  }
  return out;
}

export function sanitizeAttachments(raw: unknown, max = 60): Attachment[] {
  if (!Array.isArray(raw)) return [];
  const out: Attachment[] = [];
  for (const entry of raw) {
    if (out.length >= max) break;
    if (!isRecord(entry)) continue;
    const kind = entry.kind === 'link' ? 'link' : entry.kind === 'file' ? 'file' : null;
    if (!kind) continue;
    const uriRaw = clampText(entry.uri, 4000).trim();
    if (!uriRaw) continue;
    let uri = uriRaw;
    if (kind === 'link') {
      const normalized = normalizeLink(uriRaw);
      if (!normalized) continue;
      uri = normalized;
    }
    out.push({
      id: clampText(entry.id, 80).trim() || newId('att'),
      name: clampText(entry.name, 200).trim() || (kind === 'link' ? 'Link' : 'Documento'),
      mimeType: clampText(entry.mimeType, 120).trim() || (kind === 'link' ? 'text/uri-list' : 'application/octet-stream'),
      size: typeof entry.size === 'number' && Number.isFinite(entry.size) && entry.size > 0 ? Math.floor(entry.size) : 0,
      kind,
      uri,
      createdAt: clampText(entry.createdAt, 40) || new Date().toISOString(),
    });
  }
  return out;
}

const GEO_SOURCES: GeoSource[] = ['search', 'manual', 'ai', 'import', 'suggestion', 'demo'];
const MAX_REMINDER_MINUTES = 60 * 24 * 60; // 60 giorni

/** Normalizza un luogo geografico: coordinate valide e metadati opzionali. */
export function sanitizeGeo(raw: unknown): GeoPoint | undefined {
  if (!isRecord(raw)) return undefined;
  const lat = typeof raw.lat === 'number' ? raw.lat : typeof raw.lat === 'string' ? Number(raw.lat) : NaN;
  const lng = typeof raw.lng === 'number' ? raw.lng : typeof raw.lng === 'string' ? Number(raw.lng) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  const point: GeoPoint = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  const label = clampText(raw.label, 240).trim();
  if (label) point.label = label;
  if (typeof raw.source === 'string' && (GEO_SOURCES as string[]).includes(raw.source)) point.source = raw.source as GeoSource;
  const fetchedAt = clampText(raw.fetchedAt, 40).trim();
  if (fetchedAt) point.fetchedAt = fetchedAt;
  return point;
}

/** Normalizza un promemoria: minuti prima dell'evento, tra 1 minuto e 60 giorni. */
export function sanitizeReminder(raw: unknown): ItemReminder | undefined {
  if (!isRecord(raw)) return undefined;
  const minutes = typeof raw.minutesBefore === 'number' ? raw.minutesBefore : Number(raw.minutesBefore);
  if (!Number.isFinite(minutes)) return undefined;
  const rounded = Math.round(minutes);
  if (rounded < 1 || rounded > MAX_REMINDER_MINUTES) return undefined;
  return { minutesBefore: rounded };
}

export function sanitizeItem(raw: unknown, now: string = new Date().toISOString()): Item | null {
  if (!isRecord(raw)) return null;
  const title = clampText(raw.title, 160).trim();
  if (!title) return null;
  const item: Item = {
    id: clampText(raw.id, 80).trim() || newId('itm'),
    title,
    done: raw.done === true,
    fields: sanitizeFields(raw.fields),
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 8000) : '',
    attachments: sanitizeAttachments(raw.attachments),
    createdAt: clampText(raw.createdAt, 40) || now,
    updatedAt: clampText(raw.updatedAt, 40) || now,
  };
  const geo = sanitizeGeo(raw.geo);
  if (geo) item.geo = geo;
  const reminder = sanitizeReminder(raw.reminder);
  if (reminder) item.reminder = reminder;
  const catalogId = clampText(raw.catalogId, 80).trim();
  if (catalogId) item.catalogId = catalogId;
  if (raw.ai === true) item.ai = true;
  return item;
}

export function sanitizeSection(raw: unknown, now: string = new Date().toISOString()): Section | null {
  if (!isRecord(raw)) return null;
  const type: SectionType = isSectionType(raw.type) ? raw.type : 'custom';
  const template = SECTION_TEMPLATES[type];
  const items: Item[] = [];
  if (Array.isArray(raw.items)) {
    for (const entry of raw.items) {
      if (items.length >= 500) break;
      const item = sanitizeItem(entry, now);
      if (item) items.push(item);
    }
  }
  const seenItemIds = new Set<string>();
  for (const item of items) {
    if (seenItemIds.has(item.id)) item.id = newId('itm');
    seenItemIds.add(item.id);
  }
  const rawTitle = clampText(raw.title, 80).trim();
  let title: string;
  let titleIsCustom: boolean;
  if (type === 'custom') {
    title = rawTitle || template.title;
    titleIsCustom = true;
  } else if (typeof raw.titleIsCustom === 'boolean') {
    titleIsCustom = raw.titleIsCustom;
    title = titleIsCustom ? rawTitle || template.title : template.title;
  } else {
    // Migrazione dai dati salvati prima dell'introduzione delle lingue:
    // un titolo diverso da quello predefinito (italiano o inglese) è una rinomina.
    titleIsCustom = rawTitle.length > 0 && !isDefaultSectionTitle(type, rawTitle);
    title = titleIsCustom ? rawTitle : template.title;
  }
  return {
    id: clampText(raw.id, 80).trim() || newId('sec'),
    type,
    title,
    titleIsCustom,
    icon: clampText(raw.icon, 8).trim() || (type === 'custom' ? '📌' : template.icon),
    items,
    createdAt: clampText(raw.createdAt, 40) || now,
    updatedAt: clampText(raw.updatedAt, 40) || now,
  };
}

export function sanitizeTrip(raw: unknown, now: string = new Date().toISOString()): Trip | null {
  if (!isRecord(raw)) return null;
  const name = clampText(raw.name, 120).trim();
  if (!name) return null;
  const id = clampText(raw.id, 80).trim() || newId('trip');
  let startDate: string | null = isValidISODate(raw.startDate as string) ? (raw.startDate as string) : null;
  let endDate: string | null = isValidISODate(raw.endDate as string) ? (raw.endDate as string) : null;
  if (startDate && endDate && endDate < startDate) endDate = startDate;

  const sections: Section[] = [];
  if (Array.isArray(raw.sections)) {
    for (const entry of raw.sections) {
      if (sections.length >= 30) break;
      const section = sanitizeSection(entry, now);
      if (section) sections.push(section);
    }
  }
  const seenSectionIds = new Set<string>();
  for (const section of sections) {
    if (seenSectionIds.has(section.id)) section.id = newId('sec');
    seenSectionIds.add(section.id);
  }

  const color = typeof raw.color === 'string' && COVER_COLORS.some((c) => c.id === raw.color) ? raw.color : DEFAULT_COLOR;
  const travelersRaw = Number(raw.travelers);
  const travelers = Number.isFinite(travelersRaw) ? Math.min(20, Math.max(1, Math.round(travelersRaw))) : 1;
  const expenses = sanitizeExpenses(raw.expenses);
  return {
    id,
    name,
    destination: clampText(raw.destination, 120).trim(),
    emoji: clampText(raw.emoji, 8).trim() || DEFAULT_EMOJI,
    color,
    startDate,
    endDate,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 8000) : '',
    travelers,
    expenses,
    sections,
    createdAt: clampText(raw.createdAt, 40) || now,
    updatedAt: clampText(raw.updatedAt, 40) || now,
  };
}

export function sanitizeTrips(raw: unknown, now: string = new Date().toISOString()): Trip[] {
  if (!Array.isArray(raw)) return [];
  const trips: Trip[] = [];
  for (const entry of raw) {
    if (trips.length >= 200) break;
    const trip = sanitizeTrip(entry, now);
    if (trip) trips.push(trip);
  }
  const seen = new Set<string>();
  for (const trip of trips) {
    if (seen.has(trip.id)) trip.id = newId('trip');
    seen.add(trip.id);
  }
  return trips;
}
