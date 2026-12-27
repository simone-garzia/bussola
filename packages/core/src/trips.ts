import { getTripStatus } from './dates';
import { newId } from './ids';
import type { Locale } from './locale';
import { sanitizeFields, sanitizeGeo, sanitizeReminder } from './sanitize';
import {
  COVER_COLORS,
  DEFAULT_COLOR,
  DEFAULT_EMOJI,
  SECTION_ORDER,
  SECTION_TEMPLATES,
  isDefaultSectionTitle,
  sectionDisplayTitle,
} from './templates';
import type { Attachment, GeoPoint, Item, ItemReminder, Section, SectionType, Trip } from './types';

export interface CreateTripInput {
  name: string;
  destination?: string;
  emoji?: string;
  color?: string;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string;
  travelers?: number;
  sectionTypes?: SectionType[];
}

/** Sezioni proposte di default quando si crea un viaggio. */
export const DEFAULT_START_SECTIONS: SectionType[] = [
  'flights',
  'lodging',
  'transport',
  'food',
  'tickets',
  'inventory',
];

export function createSection(
  type: SectionType,
  opts: { id?: string; title?: string; icon?: string; now?: string } = {},
): Section {
  const now = opts.now ?? new Date().toISOString();
  const template = SECTION_TEMPLATES[type];
  const requestedTitle = (opts.title ?? '').trim();
  // Per le sezioni standard il titolo di default è canonico (italiano) e viene
  // mostrato nella lingua dell'interfaccia; un titolo diverso è una personalizzazione.
  const customTitle = type === 'custom' || (requestedTitle.length > 0 && !isDefaultSectionTitle(type, requestedTitle));
  return {
    id: opts.id ?? newId('sec'),
    type,
    title: type === 'custom' ? requestedTitle || template.title : customTitle ? requestedTitle : template.title,
    titleIsCustom: type === 'custom' ? true : customTitle,
    icon: (opts.icon ?? '').trim() || (type === 'custom' ? '📌' : template.icon),
    items: [],
    createdAt: now,
    updatedAt: now,
  };
}

export interface CreateItemInput {
  id?: string;
  title: string;
  fields?: Record<string, string>;
  notes?: string;
  done?: boolean;
  attachments?: Attachment[];
  geo?: GeoPoint;
  reminder?: ItemReminder;
  catalogId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function createItem(input: CreateItemInput, now: string = new Date().toISOString()): Item {
  const item: Item = {
    id: input.id ?? newId('itm'),
    title: input.title.trim(),
    done: input.done === true,
    fields: sanitizeFields(input.fields),
    notes: (input.notes ?? '').trim(),
    attachments: input.attachments ? [...input.attachments] : [],
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  };
  const geo = sanitizeGeo(input.geo);
  if (geo) item.geo = geo;
  const reminder = sanitizeReminder(input.reminder);
  if (reminder) item.reminder = reminder;
  const catalogId = typeof input.catalogId === 'string' ? input.catalogId.trim().slice(0, 80) : '';
  if (catalogId) item.catalogId = catalogId;
  return item;
}

export function createTrip(input: CreateTripInput, opts: { id?: string; now?: string } = {}): Trip {
  const now = opts.now ?? new Date().toISOString();
  const types = input.sectionTypes ?? DEFAULT_START_SECTIONS;
  const uniqueTypes: SectionType[] = [];
  for (const type of SECTION_ORDER) {
    if (types.includes(type) && !uniqueTypes.includes(type)) uniqueTypes.push(type);
  }
  const color = COVER_COLORS.some((c) => c.id === input.color) ? (input.color as string) : DEFAULT_COLOR;
  let startDate = input.startDate ?? null;
  let endDate = input.endDate ?? null;
  if (startDate && endDate && endDate < startDate) endDate = startDate;
  return {
    id: opts.id ?? newId('trip'),
    name: input.name.trim() || 'Viaggio senza nome',
    destination: (input.destination ?? '').trim(),
    emoji: (input.emoji ?? '').trim() || DEFAULT_EMOJI,
    color,
    startDate,
    endDate,
    notes: (input.notes ?? '').trim(),
    travelers: sanitizeTravelers(input.travelers),
    expenses: [],
    sections: uniqueTypes.map((type) => createSection(type, { now })),
    createdAt: now,
    updatedAt: now,
  };
}

/** Numero di viaggiatori normalizzato: intero tra 1 e 20 (default 1). */
export function sanitizeTravelers(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.min(20, Math.max(1, Math.round(n)));
}

export interface TripStats {
  sectionCount: number;
  itemCount: number;
  attachmentCount: number;
  hasChecklist: boolean;
  checklistTotal: number;
  checklistDone: number;
}

export function tripStats(trip: Trip): TripStats {
  let itemCount = 0;
  let attachmentCount = 0;
  let checklistTotal = 0;
  let checklistDone = 0;
  let hasChecklist = false;
  for (const section of trip.sections) {
    const checklist = section.type === 'inventory';
    if (checklist) hasChecklist = true;
    for (const item of section.items) {
      itemCount += 1;
      attachmentCount += item.attachments.length;
      if (checklist) {
        checklistTotal += 1;
        if (item.done) checklistDone += 1;
      }
    }
  }
  return {
    sectionCount: trip.sections.length,
    itemCount,
    attachmentCount,
    hasChecklist,
    checklistTotal,
    checklistDone,
  };
}

export function sectionProgress(section: Section): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const item of section.items) {
    if (section.type !== 'inventory') break;
    total += 1;
    if (item.done) done += 1;
  }
  return { done, total };
}

/** Testo in cui cercare dalla home: nome, destinazione, sezioni, elementi, note. */
export function tripSearchText(trip: Trip, locale: Locale = 'it'): string {
  const parts: string[] = [trip.name, trip.destination, trip.notes];
  for (const section of trip.sections) {
    parts.push(sectionDisplayTitle(section, locale), section.title);
    for (const item of section.items) {
      parts.push(item.title, item.notes, ...Object.values(item.fields));
    }
  }
  return parts.join(' ').toLocaleLowerCase('it-IT');
}

export function matchesQuery(trip: Trip, query: string, locale: Locale = 'it'): boolean {
  const tokens = query.toLocaleLowerCase('it-IT').split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = tripSearchText(trip, locale);
  return tokens.every((token) => haystack.includes(token));
}

const STATUS_RANK: Record<ReturnType<typeof getTripStatus>, number> = {
  ongoing: 0,
  upcoming: 1,
  draft: 2,
  past: 3,
};

/** In corso prima, poi in programma (dal più vicino), bozze, infine i conclusi (dal più recente). */
export function sortTrips(trips: Trip[], now: Date | string = new Date()): Trip[] {
  return [...trips].sort((a, b) => {
    const sa = getTripStatus(a, now);
    const sb = getTripStatus(b, now);
    if (STATUS_RANK[sa] !== STATUS_RANK[sb]) return STATUS_RANK[sa] - STATUS_RANK[sb];
    if (sa === 'upcoming' || sa === 'ongoing') {
      return (a.startDate ?? '').localeCompare(b.startDate ?? '');
    }
    if (sa === 'past') {
      const ea = a.endDate ?? a.startDate ?? '';
      const eb = b.endDate ?? b.startDate ?? '';
      return eb.localeCompare(ea);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

/** Conteggio elementi per una sezione (per badge e riepiloghi), localizzato. */
export function sectionCountLabel(section: Section, locale: Locale = 'it'): string {
  const n = section.items.length;
  const en = locale === 'en';
  if (section.type === 'inventory') {
    const { done, total } = sectionProgress(section);
    if (!total) return en ? 'empty' : 'vuota';
    return en ? `${done}/${total} packed` : `${done}/${total} pronti`;
  }
  if (n === 0) return en ? 'empty' : 'vuota';
  if (en) return n === 1 ? '1 item' : `${n} items`;
  return n === 1 ? '1 elemento' : `${n} elementi`;
}

/** Tipi di sezione standard già presenti nel viaggio. */
export function usedStandardTypes(trip: Trip): Set<SectionType> {
  return new Set(trip.sections.map((s) => s.type).filter((t) => t !== 'custom'));
}
