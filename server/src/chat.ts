import {
  applyOperations,
  isValidISODate,
  newId,
  sanitizeFields,
  sanitizeTrip,
  sectionProgress,
  SECTION_TEMPLATES,
  getTemplate,
  isDefaultSectionTitle,
  normalizeLocale,
  sectionDisplayTitle,
  toISODate,
  weekdayIt,
  type Locale,
  type Operation,
  type SectionType,
  type Trip,
} from '@bussola/core';

import {
  AiError,
  TOOLS,
  buildSystemPrompt,
  type ProviderFetch,
  type ProviderMessage,
  type ProviderResponse,
  type ToolResult,
} from './ai';
import { effectiveMode, type ServerConfig } from './config';
import { runDemoAssistant } from './demo';

export class RequestError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = 'bad_request') {
    super(message);
    this.name = 'RequestError';
    this.status = status;
    this.code = code;
  }
}

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequestBody {
  messages: ChatHistoryMessage[];
  trip: Trip;
  /** Lingua dell'interfaccia: guida le risposte dell'assistente (default: italiano). */
  locale: Locale;
}

export interface ChatResponse {
  reply: string;
  operations: Operation[];
  mode: 'ai' | 'demo';
  model?: string;
}

export interface ChatDeps {
  fetchImpl?: ProviderFetch;
  now?: Date;
}

const MAX_HISTORY = 20;
const MAX_MESSAGE_CHARS = 4000;
const MAX_TOOL_ROUNDS = 6;
const MAX_TOOL_CALLS = 40;
const MAX_OPERATIONS = 40;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateChatRequest(raw: unknown): ChatRequestBody {
  if (!isObject(raw)) throw new RequestError('Corpo della richiesta non valido.', 400, 'bad_request');
  if (!Array.isArray(raw.messages) || raw.messages.length === 0) {
    throw new RequestError('Cronologia dei messaggi mancante.', 400, 'missing_messages');
  }
  const messages: ChatHistoryMessage[] = [];
  for (const entry of raw.messages) {
    if (!isObject(entry)) continue;
    const role = entry.role === 'user' || entry.role === 'assistant' ? entry.role : null;
    if (!role || typeof entry.content !== 'string') continue;
    const content = entry.content.trim().slice(0, MAX_MESSAGE_CHARS);
    if (content) messages.push({ role, content });
  }
  // Teniamo solo gli ultimi MAX_HISTORY messaggi validi (system/tool vengono scartati).
  if (messages.length > MAX_HISTORY) messages.splice(0, messages.length - MAX_HISTORY);
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'user') {
    throw new RequestError('L’ultimo messaggio deve essere dell’utente.', 400, 'invalid_messages');
  }
  const trip = sanitizeTrip(raw.trip);
  if (!trip) throw new RequestError('Dati del viaggio mancanti o non validi.', 400, 'invalid_trip');
  return { messages, trip, locale: normalizeLocale(raw.locale) };
}

function chatEndpoint(baseUrl: string): string {
  return /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
}

async function callProvider(
  config: ServerConfig,
  fetchImpl: ProviderFetch,
  body: Record<string, unknown>,
  locale: Locale,
): Promise<ProviderResponse> {
  const en = locale === 'en';
  let res: Response;
  try {
    res = await fetchImpl(chatEndpoint(config.aiBaseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.aiApiKey}`,
        ...config.aiExtraHeaders,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.aiTimeoutMs),
    });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      const seconds = Math.round(config.aiTimeoutMs / 1000);
      throw new AiError(
        en
          ? `The AI provider did not respond within ${seconds} seconds. Please try again.`
          : `Il provider AI non ha risposto entro ${seconds} secondi. Riprova.`,
        504,
        'ai_timeout',
      );
    }
    throw new AiError(
      en
        ? 'Could not reach the AI provider. Check AI_BASE_URL and the server’s network connection.'
        : 'Impossibile contattare il provider AI. Controlla AI_BASE_URL e la connessione di rete del server.',
      502,
      'ai_unreachable',
    );
  }

  const text = await res.text();
  let data: ProviderResponse | null = null;
  try {
    data = JSON.parse(text) as ProviderResponse;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new AiError(
        en
          ? 'The AI provider rejected the API key: check AI_API_KEY in the server’s .env file.'
          : 'Il provider AI ha rifiutato la chiave API: controlla AI_API_KEY nel file .env del server.',
        502,
        'ai_auth',
      );
    }
    if (res.status === 429) {
      throw new AiError(
        en
          ? 'The AI provider rate limit was reached (429). Please try again shortly.'
          : 'Il provider AI ha raggiunto il limite di richieste (429). Riprova tra poco.',
        502,
        'ai_rate_limit',
      );
    }
    const detail = data?.error?.message ? data.error.message.slice(0, 300) : `HTTP ${res.status}`;
    throw new AiError(en ? `AI provider error (${res.status}): ${detail}` : `Errore del provider AI (${res.status}): ${detail}`, 502, 'ai_provider_error');
  }
  if (!data) {
    throw new AiError(
      en ? 'The AI provider returned an invalid response.' : 'Il provider AI ha restituito una risposta non valida.',
      502,
      'ai_bad_response',
    );
  }
  return data;
}

function fieldPatch(raw: unknown): Record<string, string> | null {
  if (!isObject(raw)) return null;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw).slice(0, 40)) {
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    const k = key.trim().slice(0, 60);
    if (!k) continue;
    out[k] = String(value).trim().slice(0, 1000);
  }
  return out;
}

/**
 * Esegue i tool dell'AI su una copia del viaggio e colleziona le operazioni
 * da inviare all'app, che le applicherà al proprio stato locale.
 */
export class TripToolbox {
  trip: Trip;
  operations: Operation[] = [];
  private calls = 0;
  private now: string;
  private locale: Locale;

  constructor(trip: Trip, now: string, locale: Locale = 'it') {
    this.trip = trip;
    this.now = now;
    this.locale = locale;
  }

  private commit(op: Operation): ToolResult | null {
    const res = applyOperations(this.trip, [op], this.now);
    if (res.applied.length !== 1) {
      return { ok: false, error: res.skipped[0]?.reason ?? 'Operazione non applicata.' };
    }
    this.trip = res.trip;
    this.operations.push(op);
    return null;
  }

  private section(sectionId: unknown) {
    if (typeof sectionId !== 'string' || !sectionId.trim()) return null;
    return this.trip.sections.find((s) => s.id === sectionId) ?? null;
  }

  run(name: string, rawArgs: unknown): ToolResult {
    this.calls += 1;
    if (this.calls > MAX_TOOL_CALLS) {
      return { ok: false, error: 'Limite di chiamate tool per questa richiesta raggiunto: rispondi con quello che hai fatto.' };
    }
    const args = isObject(rawArgs) ? rawArgs : {};
    try {
      switch (name) {
        case 'add_section':
          return this.addSection(args);
        case 'add_item':
          return this.addItem(args);
        case 'add_checklist_items':
          return this.addChecklistItems(args);
        case 'update_item':
          return this.updateItem(args);
        case 'delete_item':
          return this.deleteItem(args);
        case 'update_trip':
          return this.updateTrip(args);
        default:
          return { ok: false, error: `Tool sconosciuto: ${name}` };
      }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Errore durante l’operazione.' };
    }
  }

  private addSection(args: Record<string, unknown>): ToolResult {
    if (this.operations.length >= MAX_OPERATIONS) {
      return { ok: false, error: 'Limite di modifiche per questa richiesta raggiunto: rispondi con quello che hai fatto.' };
    }
    const rawType = typeof args.type === 'string' ? args.type.trim() : 'custom';
    const type = (Object.keys(SECTION_TEMPLATES) as SectionType[]).includes(rawType as SectionType)
      ? (rawType as SectionType)
      : 'custom';
    const template = SECTION_TEMPLATES[type];
    const requestedTitle = typeof args.title === 'string' ? args.title.trim().slice(0, 80) : '';
    const requestedIcon = typeof args.icon === 'string' ? args.icon.trim().slice(0, 8) : '';

    if (type !== 'custom') {
      const existing = this.trip.sections.find((s) => s.type === type);
      if (existing) {
        return {
          ok: false,
          error: `Esiste già una sezione di tipo "${type}" (sectionId: ${existing.id}, titolo: "${existing.title}"). Usa quella per aggiungere elementi.`,
        };
      }
    } else {
      if (!requestedTitle) return { ok: false, error: 'Per una sezione personalizzata serve un titolo.' };
      const duplicate = this.trip.sections.find((s) => s.title.toLocaleLowerCase('it-IT') === requestedTitle.toLocaleLowerCase('it-IT'));
      if (duplicate) {
        return { ok: false, error: `Esiste già una sezione intitolata "${duplicate.title}" (sectionId: ${duplicate.id}). Usa quella.` };
      }
    }

    const icon = requestedIcon || (type === 'custom' ? '📌' : template.icon);
    // Per le sezioni standard il titolo predefinito (in italiano o inglese) diventa quello
    // canonico: l'app lo mostrerà nella lingua dell'interfaccia.
    let title: string;
    let shownTitle: string;
    if (type === 'custom') {
      title = requestedTitle;
      shownTitle = requestedTitle;
    } else if (requestedTitle && !isDefaultSectionTitle(type, requestedTitle)) {
      title = requestedTitle;
      shownTitle = requestedTitle;
    } else {
      title = template.title;
      shownTitle = getTemplate(type, this.locale).title;
    }
    const id = newId('sec');
    const failure = this.commit({ op: 'addSection', section: { id, type, title, icon } });
    if (failure) return failure;
    return { ok: true, sectionId: id, title: shownTitle, type, icon };
  }

  private addItem(args: Record<string, unknown>): ToolResult {
    if (this.operations.length >= MAX_OPERATIONS) {
      return { ok: false, error: 'Limite di modifiche per questa richiesta raggiunto: rispondi con quello che hai fatto.' };
    }
    const section = this.section(args.sectionId);
    if (!section) {
      return { ok: false, error: 'Sezione non trovata: usa uno dei sectionId presenti nel viaggio, oppure crea prima la sezione con add_section.' };
    }
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 160) : '';
    if (!title) return { ok: false, error: 'Il titolo dell’elemento è obbligatorio.' };
    const fields = sanitizeFields(args.fields);
    const notes = typeof args.notes === 'string' ? args.notes.trim().slice(0, 8000) : '';
    const done = section.type === 'inventory' && args.done === true;
    const id = newId('itm');
    const failure = this.commit({
      op: 'addItem',
      sectionId: section.id,
      item: { id, title, fields, notes, done, attachments: [] },
    });
    if (failure) return failure;
    return { ok: true, itemId: id, sectionId: section.id, title, sectionTitle: section.title };
  }

  private addChecklistItems(args: Record<string, unknown>): ToolResult {
    const section = this.section(args.sectionId);
    if (!section) {
      return { ok: false, error: 'Sezione non trovata: usa uno dei sectionId presenti nel viaggio.' };
    }
    if (!Array.isArray(args.titles)) return { ok: false, error: 'Il parametro titles deve essere una lista di titoli.' };
    const titles: string[] = [];
    for (const entry of args.titles) {
      if (typeof entry !== 'string') continue;
      const t = entry.trim().slice(0, 160);
      if (t && !titles.includes(t)) titles.push(t);
    }
    if (!titles.length) return { ok: false, error: 'Nessun titolo valido da aggiungere.' };
    if (titles.length > 25) return { ok: false, error: 'Troppi elementi in una sola chiamata: massimo 25.' };
    if (this.operations.length + titles.length > MAX_OPERATIONS) {
      return { ok: false, error: 'Limite di modifiche per questa richiesta raggiunto: aggiungi meno elementi o dividi la richiesta.' };
    }
    const category = typeof args.category === 'string' ? args.category.trim().slice(0, 40) : '';
    const itemIds: string[] = [];
    for (const title of titles) {
      const id = newId('itm');
      const failure = this.commit({
        op: 'addItem',
        sectionId: section.id,
        item: { id, title, fields: category ? { category } : {}, notes: '', done: false, attachments: [] },
      });
      if (failure) return failure;
      itemIds.push(id);
    }
    return { ok: true, itemIds, sectionId: section.id, added: titles };
  }

  private updateItem(args: Record<string, unknown>): ToolResult {
    const section = this.section(args.sectionId);
    if (!section) return { ok: false, error: 'Sezione non trovata.' };
    const itemId = typeof args.itemId === 'string' ? args.itemId.trim() : '';
    const item = section.items.find((i) => i.id === itemId);
    if (!item) {
      return { ok: false, error: `Elemento non trovato nella sezione "${section.title}". Controlla l’itemId nel JSON del viaggio.` };
    }
    const patch: { title?: string; fields?: Record<string, string>; notes?: string; done?: boolean } = {};
    if (args.title !== undefined) {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 160) : '';
      if (!title) return { ok: false, error: 'Il titolo non può essere vuoto.' };
      patch.title = title;
    }
    if (args.notes !== undefined) {
      if (typeof args.notes !== 'string') return { ok: false, error: 'Il parametro notes deve essere una stringa.' };
      patch.notes = args.notes.trim().slice(0, 8000);
    }
    if (args.done !== undefined) {
      if (typeof args.done !== 'boolean') return { ok: false, error: 'Il parametro done deve essere true o false.' };
      if (section.type === 'inventory') patch.done = args.done;
    }
    if (args.fields !== undefined) {
      const fields = fieldPatch(args.fields);
      if (!fields) return { ok: false, error: 'Il parametro fields deve essere un oggetto di coppie chiave-valore.' };
      if (Object.keys(fields).length) patch.fields = fields;
    }
    if (!Object.keys(patch).length) {
      return { ok: false, error: 'Nessun campo da aggiornare: fornisci almeno uno tra title, fields, notes, done.' };
    }
    const failure = this.commit({ op: 'updateItem', sectionId: section.id, itemId, patch });
    if (failure) return failure;
    return { ok: true, itemId, sectionId: section.id, title: patch.title ?? item.title, updated: Object.keys(patch) };
  }

  private deleteItem(args: Record<string, unknown>): ToolResult {
    const section = this.section(args.sectionId);
    if (!section) return { ok: false, error: 'Sezione non trovata.' };
    const itemId = typeof args.itemId === 'string' ? args.itemId.trim() : '';
    const item = section.items.find((i) => i.id === itemId);
    if (!item) return { ok: false, error: `Elemento non trovato nella sezione "${section.title}". Controlla l’itemId.` };
    const failure = this.commit({ op: 'deleteItem', sectionId: section.id, itemId });
    if (failure) return failure;
    return { ok: true, deleted: itemId, title: item.title, sectionId: section.id };
  }

  private updateTrip(args: Record<string, unknown>): ToolResult {
    const patch: { name?: string; destination?: string; startDate?: string | null; endDate?: string | null; notes?: string } = {};
    if (args.name !== undefined) {
      const name = typeof args.name === 'string' ? args.name.trim().slice(0, 120) : '';
      if (!name) return { ok: false, error: 'Il nome del viaggio non può essere vuoto.' };
      patch.name = name;
    }
    if (args.destination !== undefined) {
      if (typeof args.destination !== 'string') return { ok: false, error: 'La destinazione deve essere una stringa.' };
      patch.destination = args.destination.trim().slice(0, 120);
    }
    if (args.notes !== undefined) {
      if (typeof args.notes !== 'string') return { ok: false, error: 'Le note devono essere una stringa.' };
      patch.notes = args.notes.slice(0, 8000);
    }
    for (const key of ['startDate', 'endDate'] as const) {
      const value = args[key];
      if (value === undefined) continue;
      if (value === null || value === '') {
        patch[key] = null;
      } else if (typeof value === 'string' && isValidISODate(value.trim())) {
        patch[key] = value.trim();
      } else {
        return { ok: false, error: `Formato data non valido per ${key}: usa YYYY-MM-DD oppure null.` };
      }
    }
    if (!Object.keys(patch).length) return { ok: false, error: 'Nessun campo da aggiornare per il viaggio.' };

    const nextStart = patch.startDate !== undefined ? patch.startDate : this.trip.startDate;
    const nextEnd = patch.endDate !== undefined ? patch.endDate : this.trip.endDate;
    if (nextStart && nextEnd && nextEnd < nextStart) {
      if (patch.startDate !== undefined && patch.endDate === undefined) {
        patch.endDate = nextStart;
      } else if (patch.endDate !== undefined && patch.startDate === undefined) {
        return {
          ok: false,
          error: `La nuova data di fine (${nextEnd}) precede la partenza (${nextStart}): aggiorna anche startDate o scegli una data successiva.`,
        };
      } else {
        return { ok: false, error: 'La data di fine non può precedere la data di inizio.' };
      }
    }
    const failure = this.commit({ op: 'updateTrip', patch });
    if (failure) return failure;
    return { ok: true, updated: Object.keys(patch), trip: { name: patch.name ?? this.trip.name, startDate: this.trip.startDate, endDate: this.trip.endDate } };
  }
}

function providerErrorMessage(data: ProviderResponse): string | null {
  const message = data.error?.message;
  return message ? message.slice(0, 300) : null;
}

export async function handleChat(
  config: ServerConfig,
  rawRequest: unknown,
  deps: ChatDeps = {},
): Promise<ChatResponse> {
  const { messages, trip, locale } = validateChatRequest(rawRequest);
  const en = locale === 'en';
  const nowDate = deps.now ?? new Date();
  const nowIso = nowDate.toISOString();
  const today = toISODate(nowDate);
  const lastUser = messages[messages.length - 1];

  if (effectiveMode(config) === 'demo') {
    const result = runDemoAssistant({ trip, message: lastUser.content, now: nowDate, locale });
    return { reply: result.reply, operations: result.operations, mode: 'demo' };
  }

  const fetchImpl: ProviderFetch = deps.fetchImpl ?? ((input, init) => fetch(input, init));
  const toolbox = new TripToolbox(trip, nowIso, locale);
  const transcript: ProviderMessage[] = [
    { role: 'system', content: buildSystemPrompt(trip, today, weekdayIt(today, locale), locale) },
    ...messages.map((m): ProviderMessage => ({ role: m.role, content: m.content })),
  ];

  let reply = '';
  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const data = await callProvider(
      config,
      fetchImpl,
      {
        model: config.aiModel,
        messages: transcript,
        tools: TOOLS,
        tool_choice: 'auto',
        temperature: 0.2,
      },
      locale,
    );
    const message = data.choices?.[0]?.message;
    if (!message) {
      throw new AiError(
        providerErrorMessage(data) ??
          (en ? 'The AI provider returned no message.' : 'Il provider AI non ha restituito alcun messaggio.'),
        502,
        'ai_bad_response',
      );
    }
    const toolCalls = Array.isArray(message.tool_calls)
      ? message.tool_calls.filter((tc) => tc && tc.type === 'function' && tc.function && typeof tc.function.name === 'string')
      : [];

    if (!toolCalls.length) {
      reply = (message.content ?? '').trim();
      break;
    }

    transcript.push({ role: 'assistant', content: message.content ?? null, tool_calls: toolCalls });
    for (const call of toolCalls) {
      let args: unknown = {};
      let result: ToolResult;
      try {
        args = call.function.arguments?.trim() ? JSON.parse(call.function.arguments) : {};
        result = toolbox.run(call.function.name, args);
      } catch {
        result = {
          ok: false,
          error: en ? 'Invalid tool arguments (unparseable JSON).' : 'Argomenti del tool non validi (JSON non interpretabile).',
        };
      }
      transcript.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  // Se il modello ha esaurito i giri di tool, chiediamo una risposta finale senza altre modifiche.
  if (!reply) {
    try {
      const finalData = await callProvider(
        config,
        fetchImpl,
        {
          model: config.aiModel,
          messages: transcript,
          tools: TOOLS,
          tool_choice: 'none',
          temperature: 0.2,
        },
        locale,
      );
      reply = (finalData.choices?.[0]?.message?.content ?? '').trim();
    } catch {
      reply = '';
    }
  }

  if (!reply) {
    reply = toolbox.operations.length
      ? en
        ? 'Done! I have updated your trip.'
        : 'Fatto! Ho aggiornato il viaggio.'
      : en
        ? 'I could not complete the request. Please try rephrasing it.'
        : 'Non sono riuscito a completare la richiesta. Prova a riformularla.';
  }

  return { reply, operations: toolbox.operations, mode: 'ai', model: config.aiModel };
}

/** Utile per la diagnostica: riepilogo compatto dello stato corrente del viaggio. */
export function tripOverview(trip: Trip): string {
  const stats = trip.sections.map((s) => {
    if (s.type === 'inventory') {
      const p = sectionProgress(s);
      return `${s.title}: ${p.done}/${p.total}`;
    }
    return `${s.title}: ${s.items.length}`;
  });
  return stats.join(' · ');
}
