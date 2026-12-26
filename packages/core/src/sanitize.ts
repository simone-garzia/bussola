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
import type { Attachment, Item, Section, SectionType, Trip } from './types';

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

export function sanitizeItem(raw: unknown, now: string = new Date().toISOString()): Item | null {
  if (!isRecord(raw)) return null;
  const title = clampText(raw.title, 160).trim();
  if (!title) return null;
  return {
    id: clampText(raw.id, 80).trim() || newId('itm'),
    title,
    done: raw.done === true,
    fields: sanitizeFields(raw.fields),
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 8000) : '',
    attachments: sanitizeAttachments(raw.attachments),
    createdAt: clampText(raw.createdAt, 40) || now,
    updatedAt: clampText(raw.updatedAt, 40) || now,
  };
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
  return {
    id,
    name,
    destination: clampText(raw.destination, 120).trim(),
    emoji: clampText(raw.emoji, 8).trim() || DEFAULT_EMOJI,
    color,
    startDate,
    endDate,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 8000) : '',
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
