import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const SERVER_KEY = 'bussola.settings.aiServerUrl.v1';
const CHAT_PREFIX = 'bussola.chat.v1.';

export function defaultServerUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_AI_SERVER_URL;
  if (fromEnv && fromEnv.trim()) return normalizeServerUrl(fromEnv);
  const host = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${host}:8787`;
}

/** Aggiunge http:// se manca lo schema e rimuove gli slash finali. Stringa vuota se non valido. */
export function normalizeServerUrl(raw: string): string {
  let value = raw.trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return value.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export async function loadServerUrl(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(SERVER_KEY);
    if (stored && normalizeServerUrl(stored)) return normalizeServerUrl(stored);
  } catch {
    // storage non disponibile: usiamo il default
  }
  return defaultServerUrl();
}

export async function saveServerUrl(url: string): Promise<void> {
  const clean = normalizeServerUrl(url);
  try {
    if (clean) await AsyncStorage.setItem(SERVER_KEY, clean);
    else await AsyncStorage.removeItem(SERVER_KEY);
  } catch {
    // ignora: l'indirizzo resta valido per la sessione corrente
  }
}

export interface StoredChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  operations?: string[];
  error?: boolean;
  mode?: 'ai' | 'demo';
}

const MAX_STORED_MESSAGES = 40;

export async function loadChat(tripId: string): Promise<StoredChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_PREFIX + tripId);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: StoredChatMessage[] = [];
    for (const entry of parsed) {
      if (typeof entry !== 'object' || entry === null) continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.id !== 'string' || typeof e.content !== 'string') continue;
      if (e.role !== 'user' && e.role !== 'assistant') continue;
      out.push({
        id: e.id,
        role: e.role,
        content: e.content,
        operations: Array.isArray(e.operations) ? e.operations.filter((o): o is string => typeof o === 'string').slice(0, 30) : undefined,
        error: e.error === true ? true : undefined,
        mode: e.mode === 'ai' || e.mode === 'demo' ? e.mode : undefined,
      });
    }
    return out.slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

export async function saveChat(tripId: string, messages: StoredChatMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CHAT_PREFIX + tripId, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
  } catch {
    // la cronologia è un extra: se non si salva, la chat funziona comunque
  }
}

export async function clearChat(tripId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(CHAT_PREFIX + tripId);
  } catch {
    // ignora
  }
}

export async function removeChats(tripIds: string[]): Promise<void> {
  try {
    if (tripIds.length) await AsyncStorage.multiRemove(tripIds.map((id) => CHAT_PREFIX + id));
  } catch {
    // ignora
  }
}
