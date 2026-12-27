import type { Locale } from './locale';
import type { Trip } from './types';

/**
 * Catalogo statico della valigia: voci predefinite, gratuite e offline.
 * I suggerimenti dipendono da durata del viaggio, stagione (dal mese di partenza)
 * e parole chiave della destinazione (mare, montagna…). Nessuna AI, nessuna rete.
 */

export type PackingCategoryId = 'documents' | 'money' | 'tech' | 'clothing' | 'toiletries' | 'health' | 'bag' | 'misc';

export interface PackingCategory {
  id: PackingCategoryId;
  it: string;
  en: string;
  emoji: string;
}

export const PACKING_CATEGORIES: PackingCategory[] = [
  { id: 'documents', it: 'Documenti', en: 'Documents', emoji: '🪪' },
  { id: 'money', it: 'Soldi e carte', en: 'Money & cards', emoji: '💳' },
  { id: 'tech', it: 'Elettronica', en: 'Electronics', emoji: '🔌' },
  { id: 'clothing', it: 'Abbigliamento', en: 'Clothing', emoji: '👕' },
  { id: 'toiletries', it: 'Igiene', en: 'Toiletries', emoji: '🧴' },
  { id: 'health', it: 'Salute', en: 'Health', emoji: '💊' },
  { id: 'bag', it: 'Bagaglio', en: 'Luggage', emoji: '🎒' },
  { id: 'misc', it: 'Varie', en: 'Misc', emoji: '✨' },
];

type PackingCondition = 'warm' | 'cold' | 'mild' | 'beach' | 'mountain';

interface CatalogEntry {
  id: string;
  category: PackingCategoryId;
  it: string;
  en: string;
  /** Quantità fissa oppure 'days' (pari ai giorni di viaggio, con tetto). */
  qty?: number | 'days';
  /** Se assente la voce è sempre suggerita; altrimenti solo con una condizione attiva. */
  when?: PackingCondition[];
}

const CATALOG: CatalogEntry[] = [
  // Documenti
  { id: 'passport', category: 'documents', it: 'Passaporto o carta d’identità', en: 'Passport or ID card', qty: 1 },
  { id: 'tickets', category: 'documents', it: 'Prenotazioni e biglietti (anche offline)', en: 'Bookings and tickets (offline too)', qty: 1 },
  { id: 'insurance', category: 'documents', it: 'Tessera sanitaria / assicurazione di viaggio', en: 'Health card / travel insurance', qty: 1 },
  { id: 'licence', category: 'documents', it: 'Patente di guida', en: 'Driving licence', qty: 1 },
  { id: 'cards_copy', category: 'documents', it: 'Copia documenti (foto o PDF)', en: 'Copies of documents (photo or PDF)', qty: 1 },
  // Soldi e carte
  { id: 'wallet', category: 'money', it: 'Portafoglio', en: 'Wallet', qty: 1 },
  { id: 'credit_card', category: 'money', it: 'Carta di credito / debito', en: 'Credit / debit card', qty: 1 },
  { id: 'cash', category: 'money', it: 'Contanti (valuta locale)', en: 'Cash (local currency)', qty: 1 },
  // Elettronica
  { id: 'phone', category: 'tech', it: 'Telefono', en: 'Phone', qty: 1 },
  { id: 'charger', category: 'tech', it: 'Caricabatterie e cavo', en: 'Charger and cable', qty: 1 },
  { id: 'power_bank', category: 'tech', it: 'Power bank', en: 'Power bank', qty: 1 },
  { id: 'plug_adapter', category: 'tech', it: 'Adattatore presa', en: 'Plug adapter', qty: 1 },
  { id: 'earphones', category: 'tech', it: 'Cuffie o auricolari', en: 'Headphones or earbuds', qty: 1 },
  { id: 'camera', category: 'tech', it: 'Fotocamera (se la usi)', en: 'Camera (if you use one)', qty: 1 },
  { id: 'roaming', category: 'tech', it: 'eSIM o roaming dati attivo', en: 'eSIM or data roaming enabled', qty: 1 },
  // Abbigliamento base
  { id: 'underwear', category: 'clothing', it: 'Mutande', en: 'Underwear', qty: 'days' },
  { id: 'socks', category: 'clothing', it: 'Calze', en: 'Socks', qty: 'days' },
  { id: 'tshirts', category: 'clothing', it: 'Magliette', en: 'T-shirts', qty: 'days' },
  { id: 'trousers', category: 'clothing', it: 'Pantaloni', en: 'Trousers', qty: 2 },
  { id: 'pyjama', category: 'clothing', it: 'Pigiama', en: 'Pyjamas', qty: 1 },
  { id: 'comfy_shoes', category: 'clothing', it: 'Scarpe comode', en: 'Comfortable shoes', qty: 1 },
  { id: 'sneakers', category: 'clothing', it: 'Scarpe da ginnastica', en: 'Sneakers', qty: 1 },
  { id: 'socks_extra', category: 'clothing', it: 'Intimo di ricambio extra', en: 'Extra change of underwear', qty: 1 },
  // Abbigliamento per stagione
  { id: 'tshirt_light', category: 'clothing', it: 'Magliette leggere', en: 'Light tops', qty: 2, when: ['warm'] },
  { id: 'shorts', category: 'clothing', it: 'Pantaloncini', en: 'Shorts', qty: 2, when: ['warm'] },
  { id: 'sundress', category: 'clothing', it: 'Vestito o gonna leggera', en: 'Light dress or skirt', qty: 1, when: ['warm'] },
  { id: 'sandals', category: 'clothing', it: 'Sandali o infradito', en: 'Sandals or flip-flops', qty: 1, when: ['warm', 'beach'] },
  { id: 'sunglasses', category: 'clothing', it: 'Occhiali da sole', en: 'Sunglasses', qty: 1, when: ['warm', 'beach', 'mild'] },
  { id: 'sun_hat', category: 'clothing', it: 'Cappello per il sole', en: 'Sun hat', qty: 1, when: ['warm', 'beach'] },
  { id: 'swimsuit', category: 'clothing', it: 'Costume da bagno', en: 'Swimsuit', qty: 1, when: ['warm', 'beach'] },
  { id: 'beach_towel', category: 'clothing', it: 'Telo mare', en: 'Beach towel', qty: 1, when: ['beach'] },
  { id: 'sweater', category: 'clothing', it: 'Maglione o felpa', en: 'Sweater or hoodie', qty: 1, when: ['cold', 'mild'] },
  { id: 'jacket', category: 'clothing', it: 'Giacca', en: 'Jacket', qty: 1, when: ['cold', 'mild'] },
  { id: 'warm_coat', category: 'clothing', it: 'Cappotto pesante', en: 'Warm coat', qty: 1, when: ['cold'] },
  { id: 'scarf', category: 'clothing', it: 'Sciarpa', en: 'Scarf', qty: 1, when: ['cold'] },
  { id: 'gloves', category: 'clothing', it: 'Guanti', en: 'Gloves', qty: 1, when: ['cold'] },
  { id: 'beanie', category: 'clothing', it: 'Cappello di lana', en: 'Woolly hat', qty: 1, when: ['cold'] },
  { id: 'thermal', category: 'clothing', it: 'Intimo termico', en: 'Thermal underwear', qty: 1, when: ['cold'] },
  { id: 'rain_jacket', category: 'clothing', it: 'Giacca impermeabile', en: 'Rain jacket', qty: 1, when: ['mild', 'cold'] },
  { id: 'umbrella', category: 'clothing', it: 'Ombrello pieghevole', en: 'Foldable umbrella', qty: 1, when: ['mild', 'cold'] },
  { id: 'hiking_boots', category: 'clothing', it: 'Scarponi da trekking', en: 'Hiking boots', qty: 1, when: ['mountain'] },
  { id: 'fleece', category: 'clothing', it: 'Pile o strato termico', en: 'Fleece or thermal layer', qty: 1, when: ['mountain'] },
  { id: 'ski_gear', category: 'clothing', it: 'Guanti e occhiali da sci', en: 'Ski gloves and goggles', qty: 1, when: ['mountain'] },
  // Igiene
  { id: 'toothbrush', category: 'toiletries', it: 'Spazzolino e dentifricio', en: 'Toothbrush and toothpaste', qty: 1 },
  { id: 'deodorant', category: 'toiletries', it: 'Deodorante', en: 'Deodorant', qty: 1 },
  { id: 'shampoo', category: 'toiletries', it: 'Shampoo e bagnoschiuma (formato viaggio)', en: 'Shampoo and shower gel (travel size)', qty: 1 },
  { id: 'hairbrush', category: 'toiletries', it: 'Spazzola o pettine', en: 'Hairbrush or comb', qty: 1 },
  { id: 'razor', category: 'toiletries', it: 'Rasoio o necessario per la barba', en: 'Razor or shaving kit', qty: 1 },
  { id: 'skincare', category: 'toiletries', it: 'Crema idratante e prodotti viso', en: 'Moisturiser and skincare', qty: 1 },
  { id: 'sunscreen', category: 'toiletries', it: 'Crema solare', en: 'Sunscreen', qty: 1, when: ['warm', 'beach', 'mountain', 'mild'] },
  { id: 'lip_balm', category: 'toiletries', it: 'Burrocacao', en: 'Lip balm', qty: 1, when: ['warm', 'cold', 'mountain'] },
  { id: 'insect_repellent', category: 'toiletries', it: 'Repellente per insetti', en: 'Insect repellent', qty: 1, when: ['warm', 'beach', 'mountain'] },
  { id: 'sanitizer', category: 'toiletries', it: 'Gel igienizzante', en: 'Hand sanitiser', qty: 1 },
  // Salute
  { id: 'meds', category: 'health', it: 'Medicine personali', en: 'Personal medication', qty: 1 },
  { id: 'first_aid', category: 'health', it: 'Kit primo soccorso (cerotti, antidolorifici)', en: 'First-aid kit (plasters, painkillers)', qty: 1 },
  { id: 'masks', category: 'health', it: 'Mascherine FFP2', en: 'FFP2 masks', qty: 1 },
  { id: 'motion_sickness', category: 'health', it: 'Rimedi per il mal di movimento', en: 'Motion sickness remedies', qty: 1 },
  // Bagaglio
  { id: 'backpack', category: 'bag', it: 'Zaino giornaliero', en: 'Day backpack', qty: 1 },
  { id: 'day_bag', category: 'bag', it: 'Borsa o marsupio', en: 'Bag or bum bag', qty: 1 },
  { id: 'packing_cubes', category: 'bag', it: 'Sacchetti o organizer per la valigia', en: 'Packing cubes or bags', qty: 1 },
  { id: 'padlock', category: 'bag', it: 'Lucchetto TSA', en: 'TSA padlock', qty: 1 },
  { id: 'laundry_bag', category: 'bag', it: 'Sacca per il bucato', en: 'Laundry bag', qty: 1 },
  { id: 'water_bottle', category: 'bag', it: 'Borraccia pieghevole', en: 'Foldable water bottle', qty: 1 },
  { id: 'reusable_bag', category: 'bag', it: 'Borsa riutilizzabile', en: 'Reusable bag', qty: 1 },
  // Varie
  { id: 'snacks', category: 'misc', it: 'Snack per il viaggio', en: 'Travel snacks', qty: 1 },
  { id: 'book', category: 'misc', it: 'Libro o e-reader', en: 'Book or e-reader', qty: 1 },
  { id: 'neck_pillow', category: 'misc', it: 'Cuscino da viaggio', en: 'Travel pillow', qty: 1 },
  { id: 'pen', category: 'misc', it: 'Penna', en: 'Pen', qty: 1 },
  { id: 'souvenir_space', category: 'misc', it: 'Spazio per i souvenir', en: 'Space for souvenirs', qty: 1 },
];

export interface PackingSuggestion {
  catalogId: string;
  title: string;
  category: string;
  categoryId: PackingCategoryId;
  qty?: string;
}

const BEACH_WORDS = ['mare', 'spiaggia', 'beach', 'isola', 'island', 'maldiv', 'santorini', 'ibiza', 'maiorca', 'mallorca', 'sardegna', 'sicilia', 'rimini', 'algarve', 'costa', 'tropea', 'elba', 'capri', 'positano', 'amalfi'];
const MOUNTAIN_WORDS = ['montagna', 'mountain', 'sci', 'ski', 'neve', 'alpi', 'alps', 'dolomiti', 'cervinia', 'cortina', 'livigno', 'val d', 'aosta', 'bolzano', 'trentino'];
const SOUTH_WORDS = ['sudafrica', 'south africa', 'argentina', 'australia', 'nuova zelanda', 'new zealand', 'cile', 'chile', 'patagonia', 'buenos aires', 'perù', 'peru', 'uruguay'];

function tripDays(trip: Pick<Trip, 'startDate' | 'endDate'>, fallback = 4): number {
  if (trip.startDate && trip.endDate) {
    const start = Date.parse(`${trip.startDate}T00:00:00Z`);
    const end = Date.parse(`${trip.endDate}T00:00:00Z`);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
    }
  }
  return fallback;
}

function seasonConditions(trip: Pick<Trip, 'destination' | 'startDate'>, now: Date): Set<PackingCondition> {
  const active = new Set<PackingCondition>();
  const monthSource = trip.startDate && /^\d{4}-\d{2}-\d{2}$/.test(trip.startDate) ? Number.parseInt(trip.startDate.slice(5, 7), 10) - 1 : now.getMonth();
  const month = Number.isFinite(monthSource) && monthSource >= 0 && monthSource <= 11 ? monthSource : now.getMonth();
  const south = SOUTH_WORDS.some((word) => trip.destination.toLocaleLowerCase('it-IT').includes(word));
  const shifted = south ? (month + 6) % 12 : month;
  if (shifted >= 5 && shifted <= 8) active.add('warm');
  else if (shifted === 11 || shifted <= 1) active.add('cold');
  else active.add('mild');
  const dest = trip.destination.toLocaleLowerCase('it-IT');
  if (BEACH_WORDS.some((word) => dest.includes(word))) active.add('beach');
  if (MOUNTAIN_WORDS.some((word) => dest.includes(word))) active.add('mountain');
  return active;
}

/** Voci della valigia suggerite per il viaggio, già filtrate per stagione e destinazione. */
export function suggestPackingItems(
  trip: Pick<Trip, 'destination' | 'startDate' | 'endDate'>,
  locale: Locale = 'it',
  now: Date = new Date(),
): PackingSuggestion[] {
  const en = locale === 'en';
  const conditions = seasonConditions(trip, now);
  const days = tripDays(trip);
  const categories = new Map(PACKING_CATEGORIES.map((c) => [c.id, en ? c.en : c.it]));
  const out: PackingSuggestion[] = [];
  for (const entry of CATALOG) {
    if (entry.when && !entry.when.some((condition) => conditions.has(condition))) continue;
    let qty: string | undefined;
    if (entry.qty === 'days') qty = String(Math.min(Math.max(days, 2), 7));
    else if (typeof entry.qty === 'number') qty = String(entry.qty);
    out.push({
      catalogId: entry.id,
      title: en ? entry.en : entry.it,
      category: categories.get(entry.category) ?? entry.category,
      categoryId: entry.category,
      ...(qty ? { qty } : {}),
    });
  }
  return out;
}

/** Numero totale di voci del catalogo (per test e documentazione). */
export const PACKING_CATALOG_SIZE = CATALOG.length;
