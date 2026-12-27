/**
 * Modello dati di Bussola.
 * Tutto è serializzabile in JSON: lo stato dell'app è composto da una lista di Trip.
 */

export type SectionType =
  | 'flights'
  | 'lodging'
  | 'transport'
  | 'food'
  | 'tickets'
  | 'inventory'
  | 'notes'
  | 'custom';

export type FieldKeyboard =
  | 'default'
  | 'numbers-and-punctuation'
  | 'url'
  | 'phone-pad'
  | 'email-address';

export interface FieldDef {
  key: string;
  label: string;
  placeholder?: string;
  keyboard?: FieldKeyboard;
  /** Il campo occupa metà riga nel form (due campi affiancati). */
  half?: boolean;
  /** Il valore è lungo e nella card occupa tutta la riga. */
  long?: boolean;
}

export interface SectionTemplate {
  type: SectionType;
  title: string;
  icon: string;
  description: string;
  /** Nome dell'elemento, es. "Volo", "Struttura". */
  itemLabel: string;
  itemPlaceholder: string;
  addLabel: string;
  /** Sfondo tenue per l'icona della sezione. */
  accent: string;
  checklist?: boolean;
  fields: FieldDef[];
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  /** Dimensione in byte, 0 se sconosciuta o per i link. */
  size: number;
  kind: 'file' | 'link';
  /**
   * Per i file: uri locale (file://… su iOS/Android, idb://… sul web).
   * Per i link: l'URL http(s) completo.
   */
  uri: string;
  createdAt: string;
}

export type GeoSource = 'search' | 'manual' | 'ai' | 'import' | 'suggestion' | 'demo';

/** Coordinate geografiche di un luogo (facoltative: gli elementi senza luogo restano validi). */
export interface GeoPoint {
  lat: number;
  lng: number;
  /** Nome leggibile del luogo, es. «Museo del Louvre, Parigi». */
  label?: string;
  source?: GeoSource;
  /** ISO: quando è stata trovata/aggiornata la posizione. */
  fetchedAt?: string;
}

/** Promemoria relativo a un elemento con data/ora (prenotazioni, visite, voli…). */
export interface ItemReminder {
  /** Minuti prima dell'evento (es. 1440 = un giorno prima). */
  minutesBefore: number;
}

export interface Item {
  id: string;
  title: string;
  /** Usato dalle checklist (inventario). */
  done: boolean;
  fields: Record<string, string>;
  notes: string;
  attachments: Attachment[];
  /** Luogo geolocalizzato (facoltativo). */
  geo?: GeoPoint;
  /** Promemoria locale (facoltativo). */
  reminder?: ItemReminder;
  /** Voce del catalogo valigia predefinito da cui deriva l'elemento (per evitare duplicati). */
  catalogId?: string;
  /** true se l'elemento è stato creato o modificato dall'assistente AI (badge «AI»). */
  ai?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Section {
  id: string;
  type: SectionType;
  title: string;
  /** true se il titolo è stato scelto dall'utente (o è una sezione personalizzata). */
  titleIsCustom: boolean;
  icon: string;
  items: Item[];
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategory = 'food' | 'transport' | 'lodging' | 'activities' | 'shopping' | 'other';

/** Spesa effettiva registrata dall'utente (per il budget del viaggio). */
export interface Expense {
  id: string;
  title: string;
  /** Importo nella valuta del viaggio (numero, es. 24.5). */
  amount: number;
  category: ExpenseCategory;
  /** Data ISO (YYYY-MM-DD) facoltativa. */
  date?: string;
  notes?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  emoji: string;
  /** Id della palette in COVER_COLORS. */
  color: string;
  /** Data ISO (YYYY-MM-DD) oppure null. */
  startDate: string | null;
  endDate: string | null;
  notes: string;
  /** Numero di viaggiatori (default 1): moltiplica quantità valigia e quote budget. */
  travelers?: number;
  /** Spese registrate durante il viaggio (default: lista vuota). */
  expenses?: Expense[];
  sections: Section[];
  createdAt: string;
  updatedAt: string;
}

export type TripPatch = Partial<
  Pick<Trip, 'name' | 'destination' | 'startDate' | 'endDate' | 'notes' | 'emoji' | 'color' | 'travelers'>
>;

export type ItemPatch = Partial<Pick<Item, 'title' | 'done' | 'notes' | 'attachments' | 'catalogId'>> & {
  fields?: Record<string, string>;
  /** null rimuove il luogo. */
  geo?: GeoPoint | null;
  /** null rimuove il promemoria. */
  reminder?: ItemReminder | null;
};

export type TripStatus = 'draft' | 'upcoming' | 'ongoing' | 'past';

/** Operazione atomica applicabile a un viaggio (usata dall'AI e dai test). */
export type Operation =
  | { op: 'updateTrip'; patch: TripPatch }
  | {
      op: 'addSection';
      section: { id: string; type: SectionType; title: string; icon: string };
    }
  | { op: 'updateSection'; sectionId: string; patch: { title?: string; icon?: string } }
  | { op: 'deleteSection'; sectionId: string }
  | {
      op: 'addItem';
      sectionId: string;
      item: {
        id: string;
        title: string;
        fields?: Record<string, string>;
        notes?: string;
        done?: boolean;
        attachments?: Attachment[];
        geo?: GeoPoint;
        reminder?: ItemReminder;
        catalogId?: string;
      };
    }
  | { op: 'updateItem'; sectionId: string; itemId: string; patch: ItemPatch }
  | { op: 'deleteItem'; sectionId: string; itemId: string };

export interface AppliedOperation {
  op: Operation['op'];
  /** Descrizione leggibile, es. «Volo ITA 123» aggiunto a Voli. */
  label: string;
  sectionId?: string;
  itemId?: string;
}

export interface ApplyResult {
  trip: Trip;
  applied: AppliedOperation[];
  skipped: { op: string; reason: string }[];
}
