import AsyncStorage from '@react-native-async-storage/async-storage';
import { collectSmartReminders, computeReminderDate, formatReminderOffset, type Locale, type Trip } from '@bussola/core';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { translate } from './i18n';

/**
 * Promemoria locali (nessun server, nessun costo): ogni elemento con `reminder`
 * e una data/ora nei campi genera una notifica programmata sul dispositivo.
 * Su web le notifiche locali non sono supportate: le funzioni diventano no-op.
 */

const STORAGE_KEY = 'bussola.reminders.v1';
const CHANNEL_ID = 'reminders';
const MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;

export const notificationsSupported = Platform.OS !== 'web';

interface ScheduledEntry {
  id: string;
  fingerprint: string;
}

type ScheduledMap = Record<string, ScheduledEntry>;

let configured = false;

export function configureNotifications(): void {
  if (configured || !notificationsSupported) return;
  configured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // piattaforma senza supporto: ignora
  }
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Promemoria Bussola',
      // eslint-disable-next-line import/namespace -- AndroidImportance è riesportato con `export *` e il plugin ESLint non lo risolve
      importance: Notifications.AndroidImportance.HIGH,
    }).catch(() => undefined);
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  configureNotifications();
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (settings.granted) return 'granted';
    return settings.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'unsupported';
  }
}

/** Chiede il permesso per le notifiche (chiamare da un'azione dell'utente, es. salvataggio prenotazione). */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  configureNotifications();
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Promemoria Bussola',
        // eslint-disable-next-line import/namespace -- AndroidImportance è riesportato con `export *` e il plugin ESLint non lo risolve
        importance: Notifications.AndroidImportance.HIGH,
      }).catch(() => undefined);
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

async function loadMap(): Promise<ScheduledMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const out: ScheduledMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'object' && value !== null) {
        const v = value as { id?: unknown; fingerprint?: unknown };
        if (typeof v.id === 'string' && typeof v.fingerprint === 'string') out[key] = { id: v.id, fingerprint: v.fingerprint };
      }
    }
    return out;
  } catch {
    return {};
  }
}

async function saveMap(map: ScheduledMap): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // se non si salva, le notifiche restano comunque programmate fino al prossimo avvio
  }
}

function formatWhen(date: Date, locale: Locale): string {
  try {
    const tag = locale === 'en' ? 'en-GB' : 'it-IT';
    const day = date.toLocaleDateString(tag, { day: 'numeric', month: 'short' });
    const time = date.toLocaleTimeString(tag, { hour: '2-digit', minute: '2-digit' });
    return `${day}, ${time}`;
  } catch {
    return date.toISOString();
  }
}

/**
 * Riallinea le notifiche programmate allo stato dei viaggi: cancella quelle
 * rimosse o modificate e programma le nuove (solo se il permesso è concesso).
 */
export async function syncReminders(trips: Trip[], locale: Locale): Promise<void> {
  if (!notificationsSupported) return;
  configureNotifications();
  try {
    const permission = await getNotificationPermission();
    const existing = await loadMap();
    const desired = new Map<string, { fingerprint: string; trigger: Date; title: string; body: string }>();
    const now = Date.now();
    for (const trip of trips) {
      for (const section of trip.sections) {
        for (const item of section.items) {
          if (!item.reminder) continue;
          const trigger = computeReminderDate(item);
          if (!trigger) continue;
          if (trigger.getTime() <= now || trigger.getTime() > now + MAX_AHEAD_MS) continue;
          const key = `${trip.id}:${item.id}`;
          const fingerprint = `${trigger.getTime()}:${item.reminder.minutesBefore}:${item.title}`;
          desired.set(key, {
            fingerprint,
            trigger,
            title: translate(locale, 'notif.title', { title: item.title }),
            body: translate(locale, 'notif.body', {
              trip: trip.name,
              when: formatWhen(trigger, locale),
              offset: formatReminderOffset(item.reminder.minutesBefore, locale),
            }),
          });
        }
      }
    }

    // Promemoria automatici (F6): valigia, check-in volo, partenza, check-out.
    for (const trip of trips) {
      for (const smart of collectSmartReminders(trip, new Date(now + 60_000))) {
        if (smart.trigger.getTime() <= now || smart.trigger.getTime() > now + MAX_AHEAD_MS) continue;
        const when = formatWhen(smart.trigger, locale);
        let title = '';
        let body = '';
        switch (smart.kind) {
          case 'packing':
            title = translate(locale, 'notif.packing.title');
            body = translate(locale, 'notif.packing.body', { trip: trip.name });
            break;
          case 'flightCheckin':
            title = translate(locale, 'notif.flightCheckin.title', { title: smart.title });
            body = translate(locale, 'notif.flightCheckin.body', { trip: trip.name, when });
            break;
          case 'flightDeparture':
            title = translate(locale, 'notif.flightDeparture.title', { title: smart.title });
            body = translate(locale, 'notif.flightDeparture.body', { trip: trip.name, when });
            break;
          case 'checkOut':
            title = translate(locale, 'notif.checkOut.title', { title: smart.title });
            body = translate(locale, 'notif.checkOut.body', { trip: trip.name, when });
            break;
        }
        desired.set(smart.key, {
          fingerprint: `${smart.trigger.getTime()}:${smart.kind}:${smart.title}`,
          trigger: smart.trigger,
          title,
          body,
        });
      }
    }

    const next: ScheduledMap = { ...existing };
    for (const [key, entry] of Object.entries(existing)) {
      const want = desired.get(key);
      if (!want || want.fingerprint !== entry.fingerprint) {
        await Notifications.cancelScheduledNotificationAsync(entry.id).catch(() => undefined);
        delete next[key];
      }
    }
    if (permission === 'granted') {
      for (const [key, want] of desired) {
        if (next[key]?.fingerprint === want.fingerprint) continue;
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: want.title,
            body: want.body,
            sound: true,
            data: { key },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: want.trigger,
            channelId: CHANNEL_ID,
          },
        });
        next[key] = { id, fingerprint: want.fingerprint };
      }
    }
    await saveMap(next);
  } catch {
    // un errore di pianificazione non deve mai bloccare l'app
  }
}
