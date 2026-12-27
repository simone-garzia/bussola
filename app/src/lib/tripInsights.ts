import { isValidISODate, sectionProgress, type Locale, type Trip } from '@bussola/core';

import type { TranslationKey } from './translations';

export interface MissingItem {
  id: string;
  key: TranslationKey;
  params?: Record<string, string | number>;
  sectionId?: string;
  itemId?: string;
}

/**
 * «Cosa manca» per la partenza (F1): controlli semplici e locali su voli/spostamenti,
 * alloggio, codici di conferma, date delle prenotazioni e stato della valigia.
 */
export function missingPrep(trip: Trip, _locale: Locale = 'it'): MissingItem[] {
  const out: MissingItem[] = [];
  const hasFlights = trip.sections.some((s) => s.type === 'flights' && s.items.length > 0);
  const hasTransport = trip.sections.some((s) => s.type === 'transport' && s.items.length > 0);
  if (!hasFlights && !hasTransport) out.push({ id: 'no-transport', key: 'today.missingNoFlights' });

  const lodging = trip.sections.find((s) => s.type === 'lodging');
  if (!lodging || lodging.items.length === 0) {
    out.push({ id: 'no-stay', key: 'today.missingNoStay', sectionId: lodging?.id });
  } else {
    for (const item of lodging.items) {
      if (!isValidISODate(item.fields.checkIn) || !isValidISODate(item.fields.checkOut)) {
        out.push({
          id: `stay-dates-${item.id}`,
          key: 'today.missingNoStayDates',
          params: { title: item.title },
          sectionId: lodging.id,
          itemId: item.id,
        });
      }
    }
  }

  for (const section of trip.sections) {
    if (!['tickets', 'flights', 'lodging', 'transport'].includes(section.type)) continue;
    for (const item of section.items) {
      const needsCode = section.type === 'tickets' || section.type === 'flights' || section.type === 'lodging' || section.type === 'transport';
      if (needsCode && !(item.fields.confirmation ?? '').trim()) {
        out.push({
          id: `code-${item.id}`,
          key: 'today.missingConfirmation',
          params: { title: item.title },
          sectionId: section.id,
          itemId: item.id,
        });
      }
      if (section.type === 'tickets' && !isValidISODate(item.fields.date)) {
        out.push({
          id: `date-${item.id}`,
          key: 'today.missingBookingDate',
          params: { title: item.title },
          sectionId: section.id,
          itemId: item.id,
        });
      }
    }
  }

  const inventory = trip.sections.find((s) => s.type === 'inventory');
  if (!inventory || inventory.items.length === 0) {
    out.push({ id: 'pack-empty', key: 'today.missingPackEmpty', sectionId: inventory?.id });
  } else {
    const progress = sectionProgress(inventory);
    if (progress.done < progress.total) {
      out.push({
        id: 'pack',
        key: 'today.missingPack',
        params: { done: progress.done, total: progress.total },
        sectionId: inventory.id,
      });
    }
  }
  return out;
}

/** Conteggio sintetico per la card in home. */
export function missingPrepCount(trip: Trip, locale: Locale = 'it'): number {
  return missingPrep(trip, locale).length;
}
