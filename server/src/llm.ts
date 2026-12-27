import type { ProviderFetch } from './ai';
import { effectiveMode, type ServerConfig } from './config';

/**
 * Chiamata minimale a un provider compatibile OpenAI per ottenere un oggetto JSON.
 * Usata da suggerimenti (cibo, zone) e import prenotazioni. Non lancia mai:
 * se l'AI non è configurata, non risponde o risponde male, restituisce null
 * così il chiamante può usare il fallback deterministico.
 */

function chatEndpoint(baseUrl: string): string {
  return /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
}

/** Estrae il primo oggetto/array JSON da una risposta testuale (anche con code fence). */
export function extractJsonFromText(text: string): unknown {
  let candidate = text.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(candidate);
  if (fence) candidate = fence[1].trim();
  const starts = [candidate.indexOf('{'), candidate.indexOf('[')].filter((i) => i >= 0);
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const open = candidate[start];
  const close = open === '{' ? '}' : ']';
  const end = candidate.lastIndexOf(close);
  if (end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
}

export function aiAvailable(config: ServerConfig): boolean {
  return effectiveMode(config) === 'ai';
}

export async function callAiJson(
  config: ServerConfig,
  fetchImpl: ProviderFetch,
  system: string,
  user: string,
): Promise<unknown | null> {
  if (!aiAvailable(config)) return null;
  try {
    const res = await fetchImpl(chatEndpoint(config.aiBaseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.aiApiKey}`,
        ...config.aiExtraHeaders,
      },
      body: JSON.stringify({
        model: config.aiModel,
        temperature: 0.3,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(config.aiTimeoutMs),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (typeof data !== 'object' || data === null) return null;
    const content = (data as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) return null;
    return extractJsonFromText(content);
  } catch {
    return null;
  }
}
