import {
  buildTripIcs,
  collectAgendaEvents,
  formatDateRange,
  icsFileName,
  sectionDisplayTitle,
  tripStats,
  type Locale,
  type Trip,
} from '@bussola/core';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import { translate } from './i18n';

/**
 * Esportazioni condivise (F8 calendario .ics, F12 condivisione viaggio):
 * su web scaricano un file, su iOS/Android aprono il pannello di condivisione di sistema.
 */

export async function shareOrDownloadFile(
  fileName: string,
  content: string,
  mimeType: string,
  dialogTitle: string,
  uti?: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
    return;
  }
  const dir = new Directory(Paths.cache, 'bussola-export');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, fileName);
  if (file.exists) file.delete();
  file.create({ intermediates: true, overwrite: true });
  await file.write(content);
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle,
      ...(uti ? { UTI: uti } : {}),
    });
  }
}

/** Esporta gli impegni fissi del viaggio in un file .ics (calendario di sistema). */
export async function exportTripIcs(trip: Trip, locale: Locale = 'it'): Promise<{ fileName: string; events: number }> {
  const events = collectAgendaEvents(trip, locale).filter((event) => event.fixed);
  if (events.length === 0) throw new Error(translate(locale, 'trip.exportIcsEmpty'));
  const ics = buildTripIcs(trip, locale);
  const fileName = icsFileName(trip.name);
  await shareOrDownloadFile(
    fileName,
    ics,
    'text/calendar',
    translate(locale, 'trip.exportIcsDone', { fileName }),
    'public.calendar-event',
  );
  return { fileName, events: events.length };
}

/** Riassunto testuale del viaggio da condividere via messaggi/email (nessun account, nessun server). */
export function tripShareSummary(trip: Trip, locale: Locale = 'it'): string {
  const lines: string[] = [];
  const dates = formatDateRange(trip.startDate, trip.endDate, locale);
  if (dates) lines.push(dates);
  if (trip.destination) lines.push(`📍 ${trip.destination}`);
  const stats = tripStats(trip);
  if (stats.itemCount > 0) lines.push(translate(locale, 'card.itemsMany', { count: stats.itemCount }));
  for (const section of trip.sections) {
    if (section.type === 'inventory' || section.items.length === 0) continue;
    const title = sectionDisplayTitle(section, locale);
    const names = section.items.slice(0, 4).map((item) => item.title);
    const more = section.items.length > names.length ? ` +${section.items.length - names.length}` : '';
    lines.push(`• ${section.icon} ${title}: ${names.join(', ')}${more}`);
  }
  return lines.join('\n');
}

export async function shareTrip(trip: Trip, locale: Locale = 'it'): Promise<void> {
  const message = translate(locale, 'trip.shareText', {
    name: trip.name,
    summary: tripShareSummary(trip, locale),
  });
  try {
    await Share.share({ message, title: trip.name });
  } catch {
    throw new Error(translate(locale, 'trip.shareError'));
  }
}
