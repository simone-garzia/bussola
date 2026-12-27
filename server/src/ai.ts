import { sectionDisplayTitle, type Locale, type SectionType } from '@bussola/core';

/**
 * AI "reale": qualunque provider compatibile con /chat/completions e function calling.
 * Usiamo fetch nativo (Node 22) per non legarci a un SDK specifico.
 */

export class AiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 502, code = 'ai_error') {
    super(message);
    this.name = 'AiError';
    this.status = status;
    this.code = code;
  }
}

type ChatRole = 'system' | 'user' | 'assistant' | 'tool';

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface ProviderMessage {
  role: ChatRole;
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ProviderResponse {
  choices?: {
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: ToolCall[];
    };
    finish_reason?: string;
  }[];
  error?: { message?: string; type?: string; code?: string | number };
}

export type ProviderFetch = (input: string, init: RequestInit) => Promise<Response>;

export interface ToolResultOk {
  ok: true;
  [key: string]: unknown;
}
export interface ToolResultError {
  ok: false;
  error: string;
}
export type ToolResult = ToolResultOk | ToolResultError;

export interface ToolSpec {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

const ALLOWED_SECTION_TYPES = ['flights', 'lodging', 'transport', 'food', 'tickets', 'inventory', 'notes', 'custom'];

export const TOOLS: ToolSpec[] = [
  {
    type: 'function',
    function: {
      name: 'add_section',
      description:
        'Crea una nuova sezione nel viaggio. Tipi standard: flights (Voli), lodging (Pernottamenti), transport (Spostamenti), food (Cibo), tickets (Prenotazioni e visite), inventory (Inventario/checklist), notes (Note), custom (sezione personalizzata). Restituisce sectionId da usare nelle altre chiamate.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Titolo della sezione (per custom è obbligatorio un titolo sensato)' },
          type: { type: 'string', enum: ALLOWED_SECTION_TYPES, description: 'Tipo di sezione' },
          icon: { type: 'string', description: 'Emoji per la sezione (opzionale)' },
        },
        required: ['title', 'type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_item',
      description:
        'Aggiunge un elemento a una sezione esistente. Per i voli: campi airline, flightNumber, from, to, date (YYYY-MM-DD), departureTime, arrivalTime, confirmation, price, seat. Pernottamenti: address, checkIn, checkOut, confirmation, phone, price, link. Spostamenti: mode, operator, from, to, date, time, confirmation, price, link. Cibo: kind, place, area, price, tip. Prenotazioni e visite: place, type, address, date, time, price, confirmation, link. Inventario: category, qty. Note e sezioni personalizzate: usa notes. Restituisce itemId.',
      parameters: {
        type: 'object',
        properties: {
          sectionId: { type: 'string' },
          title: { type: 'string' },
          fields: { type: 'object', additionalProperties: { type: 'string' }, description: 'Campi extra come coppie chiave-valore (tutte stringhe)' },
          notes: { type: 'string' },
          done: { type: 'boolean', description: 'Solo per l’inventario: true se già pronto in valigia' },
        },
        required: ['sectionId', 'title'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_checklist_items',
      description:
        'Aggiunge più elementi in blocco a una sezione checklist (di solito l’inventario). Usalo quando l’utente elenca più cose da portare o da preparare.',
      parameters: {
        type: 'object',
        properties: {
          sectionId: { type: 'string' },
          titles: { type: 'array', items: { type: 'string' }, description: 'Titoli degli elementi da aggiungere' },
          category: { type: 'string', description: 'Categoria comune, es. Documenti, Abbigliamento, Elettronica, Igiene' },
        },
        required: ['sectionId', 'titles'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_item',
      description:
        'Modifica un elemento esistente. Fornisci solo i campi da cambiare: il titolo, le note, lo stato done (inventario) e/o i campi extra. I campi in fields vengono uniti a quelli esistenti; assegna stringa vuota "" a un campo per rimuoverlo.',
      parameters: {
        type: 'object',
        properties: {
          sectionId: { type: 'string' },
          itemId: { type: 'string' },
          title: { type: 'string' },
          fields: { type: 'object', additionalProperties: { type: 'string' } },
          notes: { type: 'string' },
          done: { type: 'boolean' },
        },
        required: ['sectionId', 'itemId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_item',
      description: 'Elimina definitivamente un elemento da una sezione.',
      parameters: {
        type: 'object',
        properties: { sectionId: { type: 'string' }, itemId: { type: 'string' } },
        required: ['sectionId', 'itemId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_trip',
      description:
        'Aggiorna i dettagli generali del viaggio: nome, destinazione, date (YYYY-MM-DD, oppure null per rimuoverle), note. Fornisci solo i campi da cambiare.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          destination: { type: 'string' },
          startDate: { type: ['string', 'null'], description: 'Data inizio YYYY-MM-DD o null' },
          endDate: { type: ['string', 'null'], description: 'Data fine YYYY-MM-DD o null' },
          notes: { type: 'string' },
        },
      },
    },
  },
];

const FIELD_GUIDE_IT = `Campi consigliati per tipo di sezione (tutti stringhe):
- flights: airline, flightNumber, from, to, date (YYYY-MM-DD), departureTime, arrivalTime, confirmation, price, seat
- lodging: address, checkIn (YYYY-MM-DD), checkOut (YYYY-MM-DD), confirmation, phone, price, link
- transport: mode, operator, from, to, date (YYYY-MM-DD), time, confirmation, price, link
- food: kind (es. "Piatto tipico", "Locale", "Street food"), place, area, price, tip
- tickets (Prenotazioni e visite): place, type, address, date (YYYY-MM-DD), time, price, confirmation, link
- inventory: category, qty (il titolo è la cosa da portare)
- notes / custom: nessun campo extra, usa notes e il titolo.`;

const FIELD_GUIDE_EN = `Recommended fields by section type (all strings):
- flights: airline, flightNumber, from, to, date (YYYY-MM-DD), departureTime, arrivalTime, confirmation, price, seat
- lodging: address, checkIn (YYYY-MM-DD), checkOut (YYYY-MM-DD), confirmation, phone, price, link
- transport: mode, operator, from, to, date (YYYY-MM-DD), time, confirmation, price, link
- food: kind (e.g. "Local dish", "Restaurant", "Street food"), place, area, price, tip
- tickets (bookings & visits): place, type, address, date (YYYY-MM-DD), time, price, confirmation, link
- inventory: category, qty (the title is the item to pack)
- notes / custom: no extra fields, use notes and the title.`;

export function buildSystemPrompt(trip: TripLike, today: string, weekday: string, locale: Locale = 'it'): string {
  const snapshot = JSON.stringify(compactTrip(trip, locale));
  if (locale === 'en') {
    return `You are "Bussola AI", the travel assistant built into the Bussola app. Today is ${weekday} ${today}.
You help the user organise the trip below: give practical advice, suggest what to add and DIRECTLY EDIT the itinerary using the provided tools.

CURRENT TRIP STATE (JSON):
${snapshot}

${FIELD_GUIDE_EN}

RULES:
- Always reply in English, in a friendly, clear and concise tone. Use bullet lists when helpful.
- For any change to the itinerary ALWAYS use the tools. Never claim you changed something unless you actually did.
- Use the exact ids from the JSON (sectionId, itemId). To add something to a section that does not exist, first call add_section and use the returned sectionId.
- When the user asks for advice (what to see, where to eat, how to get around), give concrete suggestions and then offer to add them to the itinerary; if the user asks for it or it is clearly useful, do it with the tools.
- Never make up prices, times, availability or confirmations: if something is missing, say so or ask. For flights, never invent booking codes.
- To add several packing-list items at once use add_checklist_items.
- When updating an existing item, change only the fields involved: update_item merges fields.
- To tick an inventory item use update_item with done: true.
- Interpret relative dates ("tomorrow", "on 12 August") relative to today (${today}) and always write dates as YYYY-MM-DD.
- After applying changes, summarise in one or two sentences what you did.
- If the user greets you or asks what you can do, introduce yourself briefly and give 2-3 example requests.`;
  }
  return `Sei "Bussola AI", l'assistente di viaggio integrato nell'app Bussola. Oggi è ${weekday} ${today}.
Aiuti l'utente a organizzare il viaggio qui sotto: dai consigli pratici, suggerisci cosa aggiungere e MODIFICHI direttamente l'itinerario usando i tool forniti.

STATO ATTUALE DEL VIAGGIO (JSON):
${snapshot}

${FIELD_GUIDE_IT}

REGOLE:
- Rispondi sempre in italiano, in modo amichevole, chiaro e conciso. Usa elenchi puntati quando è utile.
- Per qualsiasi modifica all'itinerario usa SEMPRE i tool. Non dire di aver modificato qualcosa se non lo hai fatto davvero.
- Usa esattamente gli id presenti nel JSON (sectionId, itemId). Per aggiungere qualcosa in una sezione che non esiste, prima chiama add_section e usa il sectionId che restituisce.
- Se l'utente chiede consigli (cosa vedere, dove mangiare, come muoversi), rispondi con suggerimenti concreti e poi proponi di aggiungerli all'itinerario; se chiede di aggiungerli o se è chiaramente utile, fallo con i tool.
- Non inventare prezzi, orari, disponibilità o conferme: se un dato non c'è, dillo o chiedilo. Per i voli non inventare codici di prenotazione.
- Per aggiungere più cose alla checklist (valigia) usa add_checklist_items.
- Quando aggiorni un elemento esistente, modifica solo i campi interessati: update_item unisce i campi.
- Per spuntare un elemento dell'inventario usa update_item con done: true.
- Interpreta date relative ("domani", "il 12 agosto") rispetto a oggi (${today}) e scrivi sempre le date come YYYY-MM-DD.
- Dopo aver applicato le modifiche, riassumi in una o due frasi cosa hai fatto.
- Se l'utente saluta o chiede cosa sai fare, presentati brevemente e cita 2-3 esempi di richieste che puoi eseguire.`;
}

/** Riduce il viaggio a ciò che serve al modello (niente campi enormi, titoli nella lingua dell'utente). */
function compactTrip(trip: TripLike, locale: Locale): unknown {
  return {
    id: trip.id,
    name: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    notes: (trip.notes ?? '').slice(0, 800),
    sections: trip.sections.map((section) => ({
      id: section.id,
      type: section.type,
      title: sectionDisplayTitle(section, locale),
      items: section.items.map((item) => ({
        id: item.id,
        title: item.title,
        ...(section.type === 'inventory' ? { done: item.done } : {}),
        ...(Object.keys(item.fields).length ? { fields: item.fields } : {}),
        ...(item.notes ? { notes: item.notes.slice(0, 700) } : {}),
        ...(item.attachments.length
          ? { attachments: item.attachments.map((a) => ({ name: a.name, kind: a.kind })) }
          : {}),
      })),
    })),
  };
}

/** Sottoinsieme strutturale di Trip sufficiente per prompt e validazione. */
export interface TripLike {
  id: string;
  name: string;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  notes?: string;
  sections: {
    id: string;
    type: SectionType;
    title: string;
    titleIsCustom?: boolean;
    items: {
      id: string;
      title: string;
      done: boolean;
      fields: Record<string, string>;
      notes: string;
      attachments: { name: string; kind: string }[];
    }[];
  }[];
}
