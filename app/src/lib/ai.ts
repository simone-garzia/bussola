import { isLocalServerUrl, parseOperations, type Locale, type Operation, type Trip } from '@bussola/core';

import { translate } from './i18n';

export interface AiChatResult {
  reply: string;
  operations: Operation[];
  mode: 'ai' | 'demo';
  model?: string;
}

export interface AiHealth {
  ok: boolean;
  mode: 'ai' | 'demo';
  model: string | null;
}

/** Errore con messaggio già pronto da mostrare all'utente. */
export class AiClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiClientError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function endpoint(serverUrl: string, path: string): string {
  return `${serverUrl.replace(/\/+$/, '')}${path}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  locale: Locale,
  remote: boolean,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'AbortError' || name === 'TimeoutError') {
      throw new AiClientError(translate(locale, remote ? 'ai.client.timeoutRemote' : 'ai.client.timeout'));
    }
    throw new AiClientError(translate(locale, 'ai.client.unreachable'));
  } finally {
    clearTimeout(timer);
  }
}

/** Timeout per il controllo di salute: breve in LAN, lungo per un server online che potrebbe essere in pausa. */
const HEALTH_TIMEOUT_LOCAL_MS = 8000;
const HEALTH_TIMEOUT_REMOTE_MS = 65_000;

async function readError(res: Response, locale: Locale): Promise<string> {
  let message = '';
  try {
    const data: unknown = await res.json();
    if (isRecord(data) && typeof data.error === 'string') message = data.error;
  } catch {
    // risposta non JSON
  }
  if (message) return message;
  if (res.status === 404) return translate(locale, 'ai.client.endpoint404');
  return translate(locale, 'ai.client.httpError', { status: res.status });
}

/** Verifica che all'indirizzo risponda il server di Bussola e in quale modalità. */
export async function checkAiHealth(serverUrl: string, locale: Locale = 'it'): Promise<AiHealth> {
  const remote = !isLocalServerUrl(serverUrl);
  const res = await fetchWithTimeout(
    endpoint(serverUrl, '/api/health'),
    { method: 'GET' },
    remote ? HEALTH_TIMEOUT_REMOTE_MS : HEALTH_TIMEOUT_LOCAL_MS,
    locale,
    remote,
  );
  if (!res.ok) throw new AiClientError(await readError(res, locale));
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new AiClientError(translate(locale, 'ai.client.notBussola'));
  }
  if (!isRecord(data) || data.ok !== true || (data.mode !== 'ai' && data.mode !== 'demo')) {
    throw new AiClientError(translate(locale, 'ai.client.notBussola'));
  }
  return { ok: true, mode: data.mode, model: typeof data.model === 'string' ? data.model : null };
}

/**
 * Prepara una copia del viaggio da inviare al server: gli uri dei file locali
 * non escono dal dispositivo (restano solo nome e tipo).
 */
function tripForAi(trip: Trip): Trip {
  return {
    ...trip,
    sections: trip.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        attachments: item.attachments.map((att) => ({
          ...att,
          uri: att.kind === 'link' ? att.uri : 'file-locale',
        })),
      })),
    })),
  };
}

export interface AiHistoryEntry {
  role: 'user' | 'assistant';
  content: string;
}

/** Invia un messaggio all'assistente e restituisce risposta e operazioni da applicare. */
export async function sendAiMessage(input: {
  serverUrl: string;
  history: AiHistoryEntry[];
  trip: Trip;
  locale?: Locale;
  timeoutMs?: number;
}): Promise<AiChatResult> {
  const { serverUrl, history, trip } = input;
  const locale: Locale = input.locale ?? 'it';
  const remote = !isLocalServerUrl(serverUrl);
  const res = await fetchWithTimeout(
    endpoint(serverUrl, '/api/ai/chat'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history, trip: tripForAi(trip), locale }),
    },
    input.timeoutMs ?? (remote ? 90_000 : 60_000),
    locale,
    remote,
  );
  if (!res.ok) throw new AiClientError(await readError(res, locale));

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new AiClientError(translate(locale, 'ai.client.badResponse'));
  }
  if (!isRecord(data) || typeof data.reply !== 'string') {
    throw new AiClientError(translate(locale, 'ai.client.badResponse'));
  }
  const mode: 'ai' | 'demo' = data.mode === 'ai' ? 'ai' : 'demo';
  return {
    reply: data.reply,
    operations: parseOperations(data.operations),
    mode,
    model: typeof data.model === 'string' ? data.model : undefined,
  };
}
