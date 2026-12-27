import type { Locale } from './locale';
import type { Section, SectionTemplate, SectionType } from './types';

export const SECTION_ORDER: SectionType[] = [
  'flights',
  'lodging',
  'transport',
  'food',
  'tickets',
  'inventory',
  'notes',
  'custom',
];

/** Template in italiano (lingua di riferimento e default dei dati persistiti). */
export const SECTION_TEMPLATES: Record<SectionType, SectionTemplate> = {
  flights: {
    type: 'flights',
    title: 'Voli',
    icon: '✈️',
    description: 'Tratte, orari, posti e codici di prenotazione.',
    itemLabel: 'Volo',
    itemPlaceholder: 'es. Volo andata Roma → Parigi',
    addLabel: 'Aggiungi volo',
    accent: '#DCE9F7',
    fields: [
      { key: 'airline', label: 'Compagnia', placeholder: 'es. ITA Airways', half: true },
      { key: 'flightNumber', label: 'Numero volo', placeholder: 'es. AZ 318', half: true },
      { key: 'from', label: 'Partenza', placeholder: 'es. Roma Fiumicino (FCO)', half: true },
      { key: 'to', label: 'Arrivo', placeholder: 'es. Parigi CDG', half: true },
      { key: 'date', label: 'Data', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'departureTime', label: 'Ora partenza', placeholder: 'es. 08:15', half: true },
      { key: 'arrivalTime', label: 'Ora arrivo', placeholder: 'es. 10:25', half: true },
      { key: 'confirmation', label: 'Codice prenotazione', placeholder: 'es. ABC123', half: true },
      { key: 'price', label: 'Costo', placeholder: 'es. 148 €', half: true },
      { key: 'seat', label: 'Posto', placeholder: 'es. 14A', half: true },
    ],
  },
  lodging: {
    type: 'lodging',
    title: 'Pernottamenti',
    icon: '🏨',
    description: 'Hotel, B&B e appartamenti con check-in e conferme.',
    itemLabel: 'Struttura',
    itemPlaceholder: 'es. Hôtel des Abbesses',
    addLabel: 'Aggiungi struttura',
    accent: '#F6E7D3',
    fields: [
      { key: 'address', label: 'Indirizzo', placeholder: 'es. 12 rue des Abbesses, Parigi', long: true },
      { key: 'checkIn', label: 'Check-in', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'checkOut', label: 'Check-out', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'confirmation', label: 'Codice prenotazione', placeholder: 'es. XYZ789', half: true },
      { key: 'price', label: 'Costo', placeholder: 'es. 620 €', half: true },
      { key: 'phone', label: 'Telefono', placeholder: 'es. +33 1 23 45 67 89', keyboard: 'phone-pad', half: true },
      { key: 'link', label: 'Link prenotazione', placeholder: 'https://…', keyboard: 'url', long: true },
    ],
  },
  transport: {
    type: 'transport',
    title: 'Spostamenti',
    icon: '🚆',
    description: 'Treni, bus, metro, auto a noleggio e transfer.',
    itemLabel: 'Spostamento',
    itemPlaceholder: 'es. Treno CDG → Gare du Nord',
    addLabel: 'Aggiungi spostamento',
    accent: '#E4E6F4',
    fields: [
      { key: 'mode', label: 'Tipo', placeholder: 'es. Treno, bus, metro…', half: true },
      { key: 'operator', label: 'Operatore', placeholder: 'es. SNCF, RATP…', half: true },
      { key: 'from', label: 'Da', placeholder: 'es. Aeroporto CDG', half: true },
      { key: 'to', label: 'A', placeholder: 'es. Gare du Nord', half: true },
      { key: 'date', label: 'Data', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'time', label: 'Ora', placeholder: 'es. 11:10', half: true },
      { key: 'confirmation', label: 'Biglietto / Conferma', placeholder: 'es. PNR o codice', half: true },
      { key: 'price', label: 'Costo', placeholder: 'es. 11,80 €', half: true },
      { key: 'link', label: 'Link', placeholder: 'https://…', keyboard: 'url', long: true },
    ],
  },
  food: {
    type: 'food',
    title: 'Cibo',
    icon: '🍝',
    description: 'Cosa mangiare di tipico e dove trovarlo.',
    itemLabel: 'Piatto o locale',
    itemPlaceholder: 'es. Cacio e pepe da Da Enzo',
    addLabel: 'Aggiungi cibo',
    accent: '#FBE3DA',
    fields: [
      { key: 'kind', label: 'Tipo', placeholder: 'es. Piatto tipico, locale, street food', half: true },
      { key: 'place', label: 'Dove', placeholder: 'es. Trastevere, Roma', half: true },
      { key: 'area', label: 'Zona', placeholder: 'es. vicino al Colosseo', half: true },
      { key: 'price', label: 'Prezzo indicativo', placeholder: 'es. 15–20 €', half: true },
      { key: 'date', label: 'Data (facoltativa)', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'time', label: 'Ora (facoltativa)', placeholder: 'es. 20:30', half: true },
      { key: 'tip', label: 'Consiglio', placeholder: 'es. prenotare la sera, provare la versione classica', long: true },
    ],
  },
  tickets: {
    type: 'tickets',
    title: 'Prenotazioni e visite',
    icon: '🎟️',
    description: 'Visite guidate, musei, eventi e prenotazioni con biglietto, promemoria e indicazioni.',
    itemLabel: 'Prenotazione o visita',
    itemPlaceholder: 'es. Visita guidata al Louvre',
    addLabel: 'Aggiungi prenotazione',
    accent: '#F7EBC6',
    fields: [
      { key: 'place', label: 'Luogo / Attrazione', placeholder: 'es. Museo del Louvre', half: true },
      { key: 'type', label: 'Tipo', placeholder: 'es. Museo, visita guidata, evento', half: true },
      { key: 'address', label: 'Indirizzo', placeholder: 'es. Rue de Rivoli, Parigi', long: true },
      { key: 'date', label: 'Data', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'time', label: 'Ora', placeholder: 'es. 09:30', half: true },
      { key: 'price', label: 'Costo', placeholder: 'es. 22 €', half: true },
      { key: 'confirmation', label: 'Codice / Riferimento', placeholder: 'es. LOUVRE-123', half: true },
      { key: 'link', label: 'Link', placeholder: 'https://…', keyboard: 'url', long: true },
    ],
  },
  inventory: {
    type: 'inventory',
    title: 'Inventario',
    icon: '🎒',
    description: 'La valigia: spunta quello che hai già preparato.',
    itemLabel: 'Cosa portare',
    itemPlaceholder: 'es. Passaporto',
    addLabel: 'Aggiungi alla valigia',
    accent: '#DDEEDF',
    checklist: true,
    fields: [
      { key: 'category', label: 'Categoria', placeholder: 'es. Documenti, Abbigliamento…', half: true },
      { key: 'qty', label: 'Quantità', placeholder: 'es. 2', half: true },
    ],
  },
  notes: {
    type: 'notes',
    title: 'Note',
    icon: '📝',
    description: 'Appunti, frasi utili, idee e promemoria.',
    itemLabel: 'Nota',
    itemPlaceholder: 'es. Frasi utili in francese',
    addLabel: 'Aggiungi nota',
    accent: '#EFE7F3',
    fields: [],
  },
  custom: {
    type: 'custom',
    title: 'Sezione personalizzata',
    icon: '📌',
    description: 'Una lista libera per qualsiasi altra esigenza.',
    itemLabel: 'Elemento',
    itemPlaceholder: 'Titolo elemento',
    addLabel: 'Aggiungi elemento',
    accent: '#E8E4DC',
    fields: [
      { key: 'date', label: 'Data (facoltativa)', placeholder: 'AAAA-MM-GG', keyboard: 'numbers-and-punctuation', half: true },
      { key: 'time', label: 'Ora (facoltativa)', placeholder: 'es. 10:00', half: true },
    ],
  },
};

interface TemplateTextEn {
  title: string;
  description: string;
  itemLabel: string;
  itemPlaceholder: string;
  addLabel: string;
  fields: Record<string, { label: string; placeholder?: string }>;
}

const TEMPLATE_TEXT_EN: Record<SectionType, TemplateTextEn> = {
  flights: {
    title: 'Flights',
    description: 'Routes, times, seats and booking codes.',
    itemLabel: 'Flight',
    itemPlaceholder: 'e.g. Outbound flight Rome → Paris',
    addLabel: 'Add flight',
    fields: {
      airline: { label: 'Airline', placeholder: 'e.g. ITA Airways' },
      flightNumber: { label: 'Flight number', placeholder: 'e.g. AZ 318' },
      from: { label: 'From', placeholder: 'e.g. Rome Fiumicino (FCO)' },
      to: { label: 'To', placeholder: 'e.g. Paris CDG' },
      date: { label: 'Date', placeholder: 'YYYY-MM-DD' },
      departureTime: { label: 'Departure time', placeholder: 'e.g. 08:15' },
      arrivalTime: { label: 'Arrival time', placeholder: 'e.g. 10:25' },
      confirmation: { label: 'Booking code', placeholder: 'e.g. ABC123' },
      price: { label: 'Cost', placeholder: 'e.g. €148' },
      seat: { label: 'Seat', placeholder: 'e.g. 14A' },
    },
  },
  lodging: {
    title: 'Stays',
    description: 'Hotels, B&Bs and apartments with check-in and confirmations.',
    itemLabel: 'Stay',
    itemPlaceholder: 'e.g. Hôtel des Abbesses',
    addLabel: 'Add stay',
    fields: {
      address: { label: 'Address', placeholder: 'e.g. 12 rue des Abbesses, Paris' },
      checkIn: { label: 'Check-in', placeholder: 'YYYY-MM-DD' },
      checkOut: { label: 'Check-out', placeholder: 'YYYY-MM-DD' },
      confirmation: { label: 'Booking code', placeholder: 'e.g. XYZ789' },
      price: { label: 'Cost', placeholder: 'e.g. €620' },
      phone: { label: 'Phone', placeholder: 'e.g. +33 1 23 45 67 89' },
      link: { label: 'Booking link', placeholder: 'https://…' },
    },
  },
  transport: {
    title: 'Transport',
    description: 'Trains, buses, metro, car rentals and transfers.',
    itemLabel: 'Transport',
    itemPlaceholder: 'e.g. Train CDG → Gare du Nord',
    addLabel: 'Add transport',
    fields: {
      mode: { label: 'Type', placeholder: 'e.g. Train, bus, metro…' },
      operator: { label: 'Operator', placeholder: 'e.g. SNCF, RATP…' },
      from: { label: 'From', placeholder: 'e.g. CDG Airport' },
      to: { label: 'To', placeholder: 'e.g. Gare du Nord' },
      date: { label: 'Date', placeholder: 'YYYY-MM-DD' },
      time: { label: 'Time', placeholder: 'e.g. 11:10' },
      confirmation: { label: 'Ticket / Confirmation', placeholder: 'e.g. PNR or code' },
      price: { label: 'Cost', placeholder: 'e.g. €11.80' },
      link: { label: 'Link', placeholder: 'https://…' },
    },
  },
  food: {
    title: 'Food',
    description: 'What to eat that’s local, and where to find it.',
    itemLabel: 'Dish or place',
    itemPlaceholder: 'e.g. Cacio e pepe at Da Enzo',
    addLabel: 'Add food',
    fields: {
      kind: { label: 'Type', placeholder: 'e.g. Local dish, restaurant, street food' },
      place: { label: 'Where', placeholder: 'e.g. Trastevere, Rome' },
      area: { label: 'Area', placeholder: 'e.g. near the Colosseum' },
      price: { label: 'Approx. price', placeholder: 'e.g. €15–20' },
      date: { label: 'Date (optional)', placeholder: 'YYYY-MM-DD' },
      time: { label: 'Time (optional)', placeholder: 'e.g. 20:30' },
      tip: { label: 'Tip', placeholder: 'e.g. book for dinner, try the classic version' },
    },
  },
  tickets: {
    title: 'Bookings & visits',
    description: 'Guided tours, museums, events and bookings with tickets, reminders and directions.',
    itemLabel: 'Booking or visit',
    itemPlaceholder: 'e.g. Guided tour of the Louvre',
    addLabel: 'Add booking',
    fields: {
      place: { label: 'Place / Attraction', placeholder: 'e.g. The Louvre' },
      type: { label: 'Type', placeholder: 'e.g. Museum, guided tour, event' },
      address: { label: 'Address', placeholder: 'e.g. Rue de Rivoli, Paris' },
      date: { label: 'Date', placeholder: 'YYYY-MM-DD' },
      time: { label: 'Time', placeholder: 'e.g. 09:30' },
      price: { label: 'Cost', placeholder: 'e.g. €22' },
      confirmation: { label: 'Code / Reference', placeholder: 'e.g. LOUVRE-123' },
      link: { label: 'Link', placeholder: 'https://…' },
    },
  },
  inventory: {
    title: 'Packing list',
    description: 'Your suitcase: tick off what you have already packed.',
    itemLabel: 'What to bring',
    itemPlaceholder: 'e.g. Passport',
    addLabel: 'Add to packing list',
    fields: {
      category: { label: 'Category', placeholder: 'e.g. Documents, Clothing…' },
      qty: { label: 'Quantity', placeholder: 'e.g. 2' },
    },
  },
  notes: {
    title: 'Notes',
    description: 'Thoughts, useful phrases, ideas and reminders.',
    itemLabel: 'Note',
    itemPlaceholder: 'e.g. Useful phrases in French',
    addLabel: 'Add note',
    fields: {},
  },
  custom: {
    title: 'Custom section',
    description: 'A free-form list for anything else you need.',
    itemLabel: 'Item',
    itemPlaceholder: 'Item title',
    addLabel: 'Add item',
    fields: {
      date: { label: 'Date (optional)', placeholder: 'YYYY-MM-DD' },
      time: { label: 'Time (optional)', placeholder: 'e.g. 10:00' },
    },
  },
};

/** Template localizzato: struttura italiana + testi nella lingua richiesta. */
export function getTemplate(type: SectionType, locale: Locale = 'it'): SectionTemplate {
  const base = SECTION_TEMPLATES[type];
  if (locale !== 'en') return base;
  const en = TEMPLATE_TEXT_EN[type];
  return {
    ...base,
    title: en.title,
    description: en.description,
    itemLabel: en.itemLabel,
    itemPlaceholder: en.itemPlaceholder,
    addLabel: en.addLabel,
    fields: base.fields.map((field) => ({
      ...field,
      label: en.fields[field.key]?.label ?? field.label,
      placeholder: en.fields[field.key]?.placeholder ?? field.placeholder,
    })),
  };
}

export function getTemplateList(locale: Locale = 'it'): SectionTemplate[] {
  return SECTION_ORDER.map((type) => getTemplate(type, locale));
}

/** Vecchi titoli predefiniti (prima dei cambi di nome): restano riconosciuti come standard. */
const LEGACY_TITLES: Partial<Record<SectionType, string[]>> = {
  tickets: ['Biglietti', 'Tickets'],
};

/** Titoli di default (italiano e inglese, più eventuali nomi storici) di una sezione standard. */
export function defaultTitlesFor(type: SectionType): string[] {
  if (type === 'custom') return [];
  return [SECTION_TEMPLATES[type].title, TEMPLATE_TEXT_EN[type].title, ...(LEGACY_TITLES[type] ?? [])];
}

function foldTitle(value: string): string {
  return value.trim().toLocaleLowerCase('it-IT');
}

/** true se il titolo corrisponde al nome predefinito della sezione (in italiano o inglese). */
export function isDefaultSectionTitle(type: SectionType, title: string): boolean {
  const target = foldTitle(title);
  return defaultTitlesFor(type).some((name) => foldTitle(name) === target);
}

/**
 * Titolo da mostrare per una sezione: le sezioni standard non rinominate
 * seguono la lingua dell'interfaccia, quelle rinominate o personalizzate no.
 */
export function sectionDisplayTitle(
  section: Pick<Section, 'type' | 'title'> & { titleIsCustom?: boolean },
  locale: Locale = 'it',
): string {
  if (section.type === 'custom' || section.titleIsCustom === true) {
    return section.title || getTemplate(section.type, locale).title;
  }
  if (section.titleIsCustom === false) return getTemplate(section.type, locale).title;
  // Compatibilità con oggetti legacy senza flag.
  if (section.title && !isDefaultSectionTitle(section.type, section.title)) return section.title;
  return getTemplate(section.type, locale).title;
}

/** Etichetta di un campo: usa il template localizzato, oppure rende leggibile la chiave. */
export function fieldLabel(type: SectionType, key: string, locale: Locale = 'it'): string {
  const def = getTemplate(type, locale).fields.find((f) => f.key === key);
  if (def) return def.label;
  const spaced = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function fieldDef(type: SectionType, key: string, locale: Locale = 'it') {
  return getTemplate(type, locale).fields.find((f) => f.key === key);
}

export interface CoverColor {
  id: string;
  name: string;
  nameEn: string;
  from: string;
  to: string;
}

export const COVER_COLORS: CoverColor[] = [
  { id: 'teal', name: 'Laguna', nameEn: 'Lagoon', from: '#0E5C66', to: '#1F8E93' },
  { id: 'terracotta', name: 'Tramonto', nameEn: 'Sunset', from: '#A83A1F', to: '#E0743E' },
  { id: 'indigo', name: 'Notte', nameEn: 'Night', from: '#1E2A5A', to: '#4A5FB8' },
  { id: 'olive', name: 'Ulivi', nameEn: 'Olive', from: '#46552A', to: '#87984C' },
  { id: 'plum', name: 'Vino', nameEn: 'Wine', from: '#53203D', to: '#9B3F6B' },
  { id: 'ocean', name: 'Oceano', nameEn: 'Ocean', from: '#0B3D6B', to: '#2E86C1' },
  { id: 'sun', name: 'Deserto', nameEn: 'Desert', from: '#8F5B12', to: '#C98A24' },
  { id: 'slate', name: 'Grafite', nameEn: 'Graphite', from: '#2B303A', to: '#5C6672' },
];

export const DEFAULT_COLOR = 'teal';

export function coverColor(id: string | undefined): CoverColor {
  return COVER_COLORS.find((c) => c.id === id) ?? COVER_COLORS[0];
}

export function coverColorName(id: string | undefined, locale: Locale = 'it'): string {
  const color = coverColor(id);
  return locale === 'en' ? color.nameEn : color.name;
}

export const TRIP_EMOJIS: string[] = [
  '🌍', '🗺️', '✈️', '🏝️', '🏔️', '🏛️', '🗼', '🎡', '🚂', '🚗', '⛵', '🎒',
  '🏕️', '🌆', '🌉', '🍜', '🍷', '🌸', '🎿', '🐠', '🌋', '🕌', '🏰', '🌴',
];

export const DEFAULT_EMOJI = '🌍';

/** Chiavi consigliate dei campi per tipo di sezione (usate nei prompt AI). */
export function schemaHintForType(type: SectionType): string {
  const t = SECTION_TEMPLATES[type];
  if (!t.fields.length) return 'nessun campo extra (usa notes)';
  return t.fields.map((f) => f.key).join(', ');
}
