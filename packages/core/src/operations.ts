import { isValidISODate } from './dates';
import { newId } from './ids';
import type { Locale } from './locale';
import { isRecord, isSectionType, sanitizeAttachments, sanitizeFields, sanitizeGeo, sanitizeReminder } from './sanitize';
import {
  COVER_COLORS,
  SECTION_TEMPLATES,
  getTemplate,
  isDefaultSectionTitle,
  sectionDisplayTitle,
} from './templates';
import type {
  AppliedOperation,
  ApplyResult,
  Item,
  ItemPatch,
  Operation,
  Section,
  Trip,
  TripPatch,
} from './types';

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' ? value.slice(0, max) : null;
}

/** Come sanitizeFields, ma conserva le stringhe vuote (servono per rimuovere un campo). */
function sanitizeFieldPatch(raw: unknown): Record<string, string> | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, string> = {};
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= 40) break;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    const k = key.trim().slice(0, 60);
    if (!k) continue;
    out[k] = String(value).trim().slice(0, 1000);
    count += 1;
  }
  return out;
}

/**
 * Convalida un'operazione proveniente dall'esterno (risposta AI, backup).
 * Restituisce null se malformata.
 */
export function parseOperation(raw: unknown): Operation | null {
  if (!isRecord(raw)) return null;
  switch (raw.op) {
    case 'updateTrip': {
      if (!isRecord(raw.patch)) return null;
      const p = raw.patch;
      const patch: TripPatch = {};
      if (typeof p.name === 'string' && p.name.trim()) patch.name = p.name.trim().slice(0, 120);
      if (typeof p.destination === 'string') patch.destination = p.destination.trim().slice(0, 120);
      if (typeof p.emoji === 'string' && p.emoji.trim()) patch.emoji = p.emoji.trim().slice(0, 8);
      if (typeof p.color === 'string' && p.color.trim()) patch.color = p.color.trim().slice(0, 30);
      if (typeof p.notes === 'string') patch.notes = p.notes.slice(0, 8000);
      if (p.startDate === null) patch.startDate = null;
      else if (typeof p.startDate === 'string' && isValidISODate(p.startDate)) patch.startDate = p.startDate;
      if (p.endDate === null) patch.endDate = null;
      else if (typeof p.endDate === 'string' && isValidISODate(p.endDate)) patch.endDate = p.endDate;
      const travelers = Number(p.travelers);
      if (Number.isFinite(travelers)) patch.travelers = Math.min(20, Math.max(1, Math.round(travelers)));
      return Object.keys(patch).length ? { op: 'updateTrip', patch } : null;
    }
    case 'addSection': {
      if (!isRecord(raw.section)) return null;
      const s = raw.section;
      const id = typeof s.id === 'string' ? s.id.trim().slice(0, 80) : '';
      if (!id || !isSectionType(s.type)) return null;
      const template = SECTION_TEMPLATES[s.type];
      return {
        op: 'addSection',
        section: {
          id,
          type: s.type,
          title: (text(s.title, 80) ?? '').trim() || template.title,
          icon: (text(s.icon, 8) ?? '').trim() || (s.type === 'custom' ? '📌' : template.icon),
        },
      };
    }
    case 'updateSection': {
      const sectionId = typeof raw.sectionId === 'string' ? raw.sectionId.trim() : '';
      if (!sectionId || !isRecord(raw.patch)) return null;
      const patch: { title?: string; icon?: string } = {};
      if (typeof raw.patch.title === 'string' && raw.patch.title.trim()) patch.title = raw.patch.title.trim().slice(0, 80);
      if (typeof raw.patch.icon === 'string' && raw.patch.icon.trim()) patch.icon = raw.patch.icon.trim().slice(0, 8);
      return Object.keys(patch).length ? { op: 'updateSection', sectionId, patch } : null;
    }
    case 'deleteSection': {
      const sectionId = typeof raw.sectionId === 'string' ? raw.sectionId.trim() : '';
      return sectionId ? { op: 'deleteSection', sectionId } : null;
    }
    case 'addItem': {
      const sectionId = typeof raw.sectionId === 'string' ? raw.sectionId.trim() : '';
      if (!sectionId || !isRecord(raw.item)) return null;
      const it = raw.item;
      const title = typeof it.title === 'string' ? it.title.trim().slice(0, 160) : '';
      if (!title) return null;
      const geo = sanitizeGeo(it.geo);
      const reminder = sanitizeReminder(it.reminder);
      const catalogId = typeof it.catalogId === 'string' ? it.catalogId.trim().slice(0, 80) : '';
      return {
        op: 'addItem',
        sectionId,
        item: {
          id: (typeof it.id === 'string' && it.id.trim().slice(0, 80)) || newId('itm'),
          title,
          fields: sanitizeFields(it.fields),
          notes: (text(it.notes, 8000) ?? '').trim(),
          done: it.done === true,
          attachments: sanitizeAttachments(it.attachments, 20),
          ...(geo ? { geo } : {}),
          ...(reminder ? { reminder } : {}),
          ...(catalogId ? { catalogId } : {}),
        },
      };
    }
    case 'updateItem': {
      const sectionId = typeof raw.sectionId === 'string' ? raw.sectionId.trim() : '';
      const itemId = typeof raw.itemId === 'string' ? raw.itemId.trim() : '';
      if (!sectionId || !itemId || !isRecord(raw.patch)) return null;
      const p = raw.patch;
      const patch: ItemPatch = {};
      if (typeof p.title === 'string' && p.title.trim()) patch.title = p.title.trim().slice(0, 160);
      if (typeof p.done === 'boolean') patch.done = p.done;
      if (typeof p.notes === 'string') patch.notes = p.notes.slice(0, 8000);
      const fields = sanitizeFieldPatch(p.fields);
      if (fields && Object.keys(fields).length) patch.fields = fields;
      if (p.geo === null) patch.geo = null;
      else {
        const geo = sanitizeGeo(p.geo);
        if (geo) patch.geo = geo;
      }
      if (p.reminder === null) patch.reminder = null;
      else {
        const reminder = sanitizeReminder(p.reminder);
        if (reminder) patch.reminder = reminder;
      }
      if (typeof p.catalogId === 'string' && p.catalogId.trim()) patch.catalogId = p.catalogId.trim().slice(0, 80);
      return Object.keys(patch).length ? { op: 'updateItem', sectionId, itemId, patch } : null;
    }
    case 'deleteItem': {
      const sectionId = typeof raw.sectionId === 'string' ? raw.sectionId.trim() : '';
      const itemId = typeof raw.itemId === 'string' ? raw.itemId.trim() : '';
      return sectionId && itemId ? { op: 'deleteItem', sectionId, itemId } : null;
    }
    default:
      return null;
  }
}

export function parseOperations(raw: unknown, max = 80): Operation[] {
  if (!Array.isArray(raw)) return [];
  const out: Operation[] = [];
  for (const entry of raw) {
    if (out.length >= max) break;
    const op = parseOperation(entry);
    if (op) out.push(op);
  }
  return out;
}

type StepResult =
  | { ok: true; trip: Trip; applied: AppliedOperation }
  | { ok: false; reason: string };

function fail(reason: string): StepResult {
  return { ok: false, reason };
}

function applyOne(trip: Trip, op: Operation, now: string, locale: Locale): StepResult {
  const en = locale === 'en';
  switch (op.op) {
    case 'updateTrip': {
      const patch: TripPatch = { ...op.patch };
      if (patch.color && !COVER_COLORS.some((c) => c.id === patch.color)) delete patch.color;
      const next: Trip = { ...trip, ...patch, updatedAt: now };
      next.sections = trip.sections;
      if (next.startDate && next.endDate && next.endDate < next.startDate) {
        if (patch.startDate !== undefined && patch.endDate === undefined) next.endDate = next.startDate;
        else next.startDate = next.endDate;
      }
      return {
        ok: true,
        trip: next,
        applied: { op: 'updateTrip', label: en ? 'Trip details updated' : 'Dettagli del viaggio aggiornati' },
      };
    }
    case 'addSection': {
      if (trip.sections.some((s) => s.id === op.section.id)) return fail('Esiste già una sezione con questo id');
      const type = op.section.type;
      const template = SECTION_TEMPLATES[type];
      const rawTitle = op.section.title.trim();
      let title: string;
      let titleIsCustom: boolean;
      if (type === 'custom') {
        title = rawTitle || template.title;
        titleIsCustom = true;
      } else if (rawTitle && !isDefaultSectionTitle(type, rawTitle)) {
        title = rawTitle;
        titleIsCustom = true;
      } else {
        title = template.title;
        titleIsCustom = false;
      }
      const section: Section = {
        id: op.section.id,
        type,
        title,
        titleIsCustom,
        icon: op.section.icon.trim() || (type === 'custom' ? '📌' : template.icon),
        items: [],
        createdAt: now,
        updatedAt: now,
      };
      const shown = sectionDisplayTitle(section, locale);
      return {
        ok: true,
        trip: { ...trip, sections: [...trip.sections, section] },
        applied: {
          op: 'addSection',
          label: en ? `Section “${shown}” created` : `Sezione «${shown}» creata`,
          sectionId: section.id,
        },
      };
    }
    case 'updateSection': {
      const section = trip.sections.find((s) => s.id === op.sectionId);
      if (!section) return fail('Sezione non trovata');
      const template = SECTION_TEMPLATES[section.type];
      let title = section.title;
      let titleIsCustom = section.titleIsCustom === true;
      const rawTitle = op.patch.title?.trim();
      if (rawTitle) {
        if (section.type === 'custom') {
          title = rawTitle;
          titleIsCustom = true;
        } else if (isDefaultSectionTitle(section.type, rawTitle)) {
          title = getTemplate(section.type, 'it').title;
          titleIsCustom = false;
        } else {
          title = rawTitle;
          titleIsCustom = true;
        }
      }
      const icon = op.patch.icon?.trim() || section.icon;
      if (!rawTitle && !op.patch.icon?.trim()) {
        title = section.title || template.title;
        titleIsCustom = section.titleIsCustom === true;
      }
      const next: Section = { ...section, title: title || template.title, titleIsCustom, icon, updatedAt: now };
      const shown = sectionDisplayTitle(next, locale);
      return {
        ok: true,
        trip: { ...trip, sections: trip.sections.map((s) => (s.id === section.id ? next : s)) },
        applied: {
          op: 'updateSection',
          label: en ? `Section “${shown}” updated` : `Sezione «${shown}» aggiornata`,
          sectionId: section.id,
        },
      };
    }
    case 'deleteSection': {
      const section = trip.sections.find((s) => s.id === op.sectionId);
      if (!section) return fail('Sezione non trovata');
      const shown = sectionDisplayTitle(section, locale);
      return {
        ok: true,
        trip: { ...trip, sections: trip.sections.filter((s) => s.id !== section.id) },
        applied: {
          op: 'deleteSection',
          label: en ? `Section “${shown}” deleted` : `Sezione «${shown}» eliminata`,
          sectionId: section.id,
        },
      };
    }
    case 'addItem': {
      const section = trip.sections.find((s) => s.id === op.sectionId);
      if (!section) return fail('Sezione non trovata');
      const title = op.item.title.trim();
      if (!title) return fail('Titolo mancante');
      const item: Item = {
        id: op.item.id,
        title,
        done: section.type === 'inventory' && op.item.done === true,
        fields: sanitizeFields(op.item.fields),
        notes: (op.item.notes ?? '').trim(),
        attachments: sanitizeAttachments(op.item.attachments, 20),
        createdAt: now,
        updatedAt: now,
      };
      const geo = sanitizeGeo(op.item.geo);
      if (geo) item.geo = geo;
      const reminder = sanitizeReminder(op.item.reminder);
      if (reminder) item.reminder = reminder;
      if (op.item.catalogId) item.catalogId = op.item.catalogId;
      if (section.items.some((i) => i.id === item.id)) return fail('Elemento già esistente');
      const nextSection: Section = { ...section, items: [...section.items, item], updatedAt: now };
      const sectionTitle = sectionDisplayTitle(section, locale);
      return {
        ok: true,
        trip: { ...trip, sections: trip.sections.map((s) => (s.id === section.id ? nextSection : s)) },
        applied: {
          op: 'addItem',
          label: en ? `Added “${title}” to ${sectionTitle}` : `Aggiunto «${title}» in ${sectionTitle}`,
          sectionId: section.id,
          itemId: item.id,
        },
      };
    }
    case 'updateItem': {
      const section = trip.sections.find((s) => s.id === op.sectionId);
      if (!section) return fail('Sezione non trovata');
      const item = section.items.find((i) => i.id === op.itemId);
      if (!item) return fail('Elemento non trovato');
      const mergedFields = { ...item.fields };
      if (op.patch.fields) {
        for (const [key, value] of Object.entries(op.patch.fields)) {
          if (value === '') delete mergedFields[key];
          else mergedFields[key] = value;
        }
      }
      const nextItem: Item = {
        ...item,
        title: op.patch.title?.trim() || item.title,
        notes: op.patch.notes !== undefined ? op.patch.notes.trim() : item.notes,
        fields: mergedFields,
        done: section.type === 'inventory' && op.patch.done !== undefined ? op.patch.done : item.done,
        updatedAt: now,
      };
      if (op.patch.geo === null) delete nextItem.geo;
      else if (op.patch.geo !== undefined) nextItem.geo = sanitizeGeo(op.patch.geo);
      if (op.patch.reminder === null) delete nextItem.reminder;
      else if (op.patch.reminder !== undefined) nextItem.reminder = sanitizeReminder(op.patch.reminder);
      if (op.patch.catalogId !== undefined) nextItem.catalogId = op.patch.catalogId;
      const nextSection: Section = {
        ...section,
        items: section.items.map((i) => (i.id === item.id ? nextItem : i)),
        updatedAt: now,
      };
      return {
        ok: true,
        trip: { ...trip, sections: trip.sections.map((s) => (s.id === section.id ? nextSection : s)) },
        applied: {
          op: 'updateItem',
          label: en ? `Updated “${nextItem.title}”` : `Aggiornato «${nextItem.title}»`,
          sectionId: section.id,
          itemId: item.id,
        },
      };
    }
    case 'deleteItem': {
      const section = trip.sections.find((s) => s.id === op.sectionId);
      if (!section) return fail('Sezione non trovata');
      const item = section.items.find((i) => i.id === op.itemId);
      if (!item) return fail('Elemento non trovato');
      const nextSection: Section = {
        ...section,
        items: section.items.filter((i) => i.id !== item.id),
        updatedAt: now,
      };
      return {
        ok: true,
        trip: { ...trip, sections: trip.sections.map((s) => (s.id === section.id ? nextSection : s)) },
        applied: {
          op: 'deleteItem',
          label: en ? `Deleted “${item.title}”` : `Eliminato «${item.title}»`,
          sectionId: section.id,
          itemId: item.id,
        },
      };
    }
    default:
      return fail('Operazione sconosciuta');
  }
}

/**
 * Applica in sequenza le operazioni a un viaggio senza mutare l'originale.
 * Le operazioni che falliscono (sezione inesistente, dati non validi…) vengono saltate.
 */
export function applyOperations(
  trip: Trip,
  operations: Operation[],
  now: string = new Date().toISOString(),
  locale: Locale = 'it',
): ApplyResult {
  let current = trip;
  const applied: AppliedOperation[] = [];
  const skipped: { op: string; reason: string }[] = [];

  for (const raw of operations) {
    const op = parseOperation(raw);
    if (!op) {
      skipped.push({ op: isRecord(raw) && typeof raw.op === 'string' ? raw.op : 'sconosciuta', reason: 'Operazione non valida' });
      continue;
    }
    const result = applyOne(current, op, now, locale);
    if (result.ok) {
      current = result.trip;
      applied.push(result.applied);
    } else {
      skipped.push({ op: op.op, reason: result.reason });
    }
  }

  if (applied.length > 0) current = { ...current, updatedAt: now };
  return { trip: current, applied, skipped };
}
