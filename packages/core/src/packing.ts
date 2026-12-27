import type { Locale } from './locale';
import type { Trip } from './types';
import type { WeatherDay } from './weather';

/**
 * Catalogo statico della valigia: voci predefinite, gratuite e offline.
 * I suggerimenti dipendono da durata del viaggio, stagione (dal mese di partenza)
 * e parole chiave della destinazione (mare, montagna/trekking…). Nessuna AI, nessuna rete.
 *
 * Sezioni: Documenti, Soldi e carte, Elettronica, Vestiario, Letto e riposo,
 * Trekking e sport, Bagno e igiene, Salute, Bagaglio, Varie.
 * Riferimenti usati per la completezza: checklist di OutdoorGearLab, SmarterTravel,
 * Eagle Creek, REI, MonkeyTravel, CleverHiker (2026).
 */

export type PackingCategoryId =
  | 'documents'
  | 'money'
  | 'tech'
  | 'clothing'
  | 'sleep'
  | 'trekking'
  | 'toiletries'
  | 'health'
  | 'bag'
  | 'misc';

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
  { id: 'clothing', it: 'Vestiario', en: 'Clothing', emoji: '👕' },
  { id: 'sleep', it: 'Letto e riposo', en: 'Sleep & rest', emoji: '🛌' },
  { id: 'trekking', it: 'Trekking e sport', en: 'Trekking & sport', emoji: '🥾' },
  { id: 'toiletries', it: 'Bagno e igiene', en: 'Bathroom & toiletries', emoji: '🧴' },
  { id: 'health', it: 'Salute', en: 'Health', emoji: '💊' },
  { id: 'bag', it: 'Bagaglio', en: 'Luggage', emoji: '🎒' },
  { id: 'misc', it: 'Varie', en: 'Misc', emoji: '✨' },
];

type PackingCondition = 'warm' | 'cold' | 'mild' | 'beach' | 'mountain' | 'trekking' | 'snow';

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
  // ── Documenti ────────────────────────────────────────────────────────────
  { id: 'passport', category: 'documents', it: 'Passaporto o carta d’identità', en: 'Passport or ID card', qty: 1 },
  { id: 'tickets', category: 'documents', it: 'Prenotazioni e biglietti (anche offline)', en: 'Bookings and tickets (offline too)', qty: 1 },
  { id: 'insurance', category: 'documents', it: 'Tessera sanitaria / assicurazione di viaggio', en: 'Health card / travel insurance', qty: 1 },
  { id: 'licence', category: 'documents', it: 'Patente di guida', en: 'Driving licence', qty: 1 },
  { id: 'cards_copy', category: 'documents', it: 'Copia documenti (foto o PDF)', en: 'Copies of documents (photo or PDF)', qty: 1 },
  { id: 'visa', category: 'documents', it: 'Visto o permesso di soggiorno', en: 'Visa or residence permit', qty: 1 },
  { id: 'id_photos', category: 'documents', it: 'Foto tessera', en: 'Passport photos', qty: 2 },
  { id: 'emergency_contacts', category: 'documents', it: 'Contatti di emergenza (scritti)', en: 'Emergency contacts (written)', qty: 1 },
  { id: 'student_card', category: 'documents', it: 'Tessera studente / carte agevolazioni', en: 'Student card / discount cards', qty: 1 },
  { id: 'international_licence', category: 'documents', it: 'Patente internazionale', en: 'International driving permit', qty: 1 },

  // ── Soldi e carte ────────────────────────────────────────────────────────
  { id: 'wallet', category: 'money', it: 'Portafoglio', en: 'Wallet', qty: 1 },
  { id: 'credit_card', category: 'money', it: 'Carta di credito', en: 'Credit card', qty: 1 },
  { id: 'debit_card', category: 'money', it: 'Carta di debito', en: 'Debit card', qty: 1 },
  { id: 'cash', category: 'money', it: 'Contanti (valuta locale)', en: 'Cash (local currency)', qty: 1 },
  { id: 'coins', category: 'money', it: 'Monetine per mance e trasporti', en: 'Coins for tips and transport', qty: 1 },
  { id: 'money_belt', category: 'money', it: 'Marsupio porta-documenti antifurto', en: 'Anti-theft money belt', qty: 1 },

  // ── Elettronica ──────────────────────────────────────────────────────────
  { id: 'phone', category: 'tech', it: 'Telefono', en: 'Phone', qty: 1 },
  { id: 'charger', category: 'tech', it: 'Caricabatterie e cavo', en: 'Charger and cable', qty: 1 },
  { id: 'extra_cable', category: 'tech', it: 'Cavo di ricarica extra', en: 'Extra charging cable', qty: 1 },
  { id: 'usb_multicharger', category: 'tech', it: 'Caricatore USB multipresa', en: 'Multi-port USB charger', qty: 1 },
  { id: 'power_bank', category: 'tech', it: 'Power bank', en: 'Power bank', qty: 1 },
  { id: 'plug_adapter', category: 'tech', it: 'Adattatore presa', en: 'Plug adapter', qty: 1 },
  { id: 'earphones', category: 'tech', it: 'Cuffie o auricolari', en: 'Headphones or earbuds', qty: 1 },
  { id: 'camera', category: 'tech', it: 'Fotocamera (se la usi)', en: 'Camera (if you use one)', qty: 1 },
  { id: 'sd_card', category: 'tech', it: 'Scheda di memoria / microSD', en: 'Memory card / microSD', qty: 1 },
  { id: 'tripod', category: 'tech', it: 'Mini treppiede', en: 'Mini tripod', qty: 1 },
  { id: 'roaming', category: 'tech', it: 'eSIM o roaming dati attivo', en: 'eSIM or data roaming enabled', qty: 1 },
  { id: 'tablet', category: 'tech', it: 'Tablet', en: 'Tablet', qty: 1 },
  { id: 'laptop', category: 'tech', it: 'Portatile (se ti serve)', en: 'Laptop (if needed)', qty: 1 },
  { id: 'smartwatch_charger', category: 'tech', it: 'Caricatore dello smartwatch', en: 'Smartwatch charger', qty: 1 },
  { id: 'power_strip', category: 'tech', it: 'Ciabatta o prolunga da viaggio', en: 'Travel power strip', qty: 1 },
  { id: 'batteries', category: 'tech', it: 'Pile di ricambio', en: 'Spare batteries', qty: 1 },
  { id: 'waterproof_case', category: 'tech', it: 'Custodia impermeabile per telefono', en: 'Waterproof phone case', qty: 1, when: ['beach', 'trekking'] },

  // ── Vestiario ────────────────────────────────────────────────────────────
  { id: 'underwear', category: 'clothing', it: 'Mutande', en: 'Underwear', qty: 'days' },
  { id: 'bra', category: 'clothing', it: 'Reggiseno o canottiera', en: 'Bra or undershirt', qty: 2 },
  { id: 'socks', category: 'clothing', it: 'Calze', en: 'Socks', qty: 'days' },
  { id: 'socks_extra', category: 'clothing', it: 'Intimo di ricambio extra', en: 'Extra change of underwear', qty: 1 },
  { id: 'tshirts', category: 'clothing', it: 'Magliette', en: 'T-shirts', qty: 'days' },
  { id: 'shirts', category: 'clothing', it: 'Camicie', en: 'Shirts', qty: 2 },
  { id: 'trousers', category: 'clothing', it: 'Pantaloni', en: 'Trousers', qty: 2 },
  { id: 'jeans', category: 'clothing', it: 'Jeans', en: 'Jeans', qty: 1 },
  { id: 'leggings', category: 'clothing', it: 'Leggings o pantaloni comodi', en: 'Leggings or comfy trousers', qty: 1 },
  { id: 'comfy_shoes', category: 'clothing', it: 'Scarpe comode', en: 'Comfortable shoes', qty: 1 },
  { id: 'sneakers', category: 'clothing', it: 'Scarpe da ginnastica', en: 'Sneakers', qty: 1 },
  { id: 'dress_shoes', category: 'clothing', it: 'Scarpe eleganti', en: 'Dress shoes', qty: 1 },
  { id: 'belt', category: 'clothing', it: 'Cintura', en: 'Belt', qty: 1 },
  // Stagione calda / mare
  { id: 'tshirt_light', category: 'clothing', it: 'Magliette leggere', en: 'Light tops', qty: 2, when: ['warm'] },
  { id: 'long_sleeve', category: 'clothing', it: 'Maglie a maniche lunghe', en: 'Long-sleeve tops', qty: 2, when: ['mild', 'cold'] },
  { id: 'shorts', category: 'clothing', it: 'Pantaloncini', en: 'Shorts', qty: 2, when: ['warm'] },
  { id: 'sundress', category: 'clothing', it: 'Vestito o gonna leggera', en: 'Light dress or skirt', qty: 1, when: ['warm'] },
  { id: 'skirt', category: 'clothing', it: 'Gonna', en: 'Skirt', qty: 1, when: ['warm', 'mild'] },
  { id: 'dress', category: 'clothing', it: 'Vestito', en: 'Dress', qty: 1, when: ['warm', 'mild'] },
  { id: 'polo', category: 'clothing', it: 'Polo', en: 'Polo shirts', qty: 2, when: ['warm', 'mild'] },
  { id: 'sandals', category: 'clothing', it: 'Sandali', en: 'Sandals', qty: 1, when: ['warm', 'beach'] },
  { id: 'flip_flops', category: 'clothing', it: 'Infradito', en: 'Flip-flops', qty: 1, when: ['warm', 'beach'] },
  { id: 'water_shoes', category: 'clothing', it: 'Scarpe da scoglio o da mare', en: 'Water shoes', qty: 1, when: ['beach'] },
  { id: 'sunglasses', category: 'clothing', it: 'Occhiali da sole', en: 'Sunglasses', qty: 1, when: ['warm', 'beach', 'mild'] },
  { id: 'sun_hat', category: 'clothing', it: 'Cappello per il sole', en: 'Sun hat', qty: 1, when: ['warm', 'beach'] },
  { id: 'baseball_cap', category: 'clothing', it: 'Cappellino con visiera', en: 'Baseball cap', qty: 1, when: ['warm', 'mild'] },
  { id: 'swimsuit', category: 'clothing', it: 'Costume da bagno', en: 'Swimsuit', qty: 1, when: ['warm', 'beach'] },
  { id: 'beach_towel', category: 'clothing', it: 'Telo mare', en: 'Beach towel', qty: 1, when: ['beach'] },
  // Stagione fredda / mezza stagione
  { id: 'sweater', category: 'clothing', it: 'Maglione o felpa', en: 'Sweater or hoodie', qty: 1, when: ['cold', 'mild'] },
  { id: 'cardigan', category: 'clothing', it: 'Cardigan', en: 'Cardigan', qty: 1, when: ['mild', 'cold'] },
  { id: 'vest', category: 'clothing', it: 'Gilet', en: 'Gilet', qty: 1, when: ['mild', 'cold'] },
  { id: 'jacket', category: 'clothing', it: 'Giacca', en: 'Jacket', qty: 1, when: ['cold', 'mild'] },
  { id: 'windbreaker', category: 'clothing', it: 'Giacca antivento', en: 'Windbreaker', qty: 1, when: ['mild', 'cold', 'mountain', 'trekking'] },
  { id: 'warm_coat', category: 'clothing', it: 'Cappotto pesante', en: 'Warm coat', qty: 1, when: ['cold'] },
  { id: 'scarf', category: 'clothing', it: 'Sciarpa', en: 'Scarf', qty: 1, when: ['cold'] },
  { id: 'gloves', category: 'clothing', it: 'Guanti', en: 'Gloves', qty: 1, when: ['cold'] },
  { id: 'beanie', category: 'clothing', it: 'Cappello di lana', en: 'Woolly hat', qty: 1, when: ['cold'] },
  { id: 'thermal', category: 'clothing', it: 'Intimo termico', en: 'Thermal underwear', qty: 1, when: ['cold'] },
  { id: 'socks_wool', category: 'clothing', it: 'Calze di lana', en: 'Wool socks', qty: 2, when: ['cold'] },
  { id: 'tights', category: 'clothing', it: 'Collant', en: 'Tights', qty: 1, when: ['cold', 'mild'] },
  { id: 'rain_jacket', category: 'clothing', it: 'Giacca impermeabile', en: 'Rain jacket', qty: 1, when: ['mild', 'cold'] },
  { id: 'poncho', category: 'clothing', it: 'Poncho antipioggia', en: 'Rain poncho', qty: 1, when: ['mild', 'cold', 'trekking'] },
  { id: 'umbrella', category: 'clothing', it: 'Ombrello pieghevole', en: 'Foldable umbrella', qty: 1, when: ['mild', 'cold'] },
  // Elegante (sempre disponibile, si aggiunge solo se serve)
  { id: 'formal_outfit', category: 'clothing', it: 'Abito elegante (per cena o eventi)', en: 'Smart outfit (dinner or events)', qty: 1 },
  { id: 'blazer', category: 'clothing', it: 'Blazer o giacca elegante', en: 'Blazer or smart jacket', qty: 1 },

  // ── Letto e riposo ───────────────────────────────────────────────────────
  { id: 'pajama_light', category: 'sleep', it: 'Pigiama leggero', en: 'Light pyjamas', qty: 1 },
  { id: 'pajama_heavy', category: 'sleep', it: 'Pigiama pesante', en: 'Warm pyjamas', qty: 1, when: ['cold'] },
  { id: 'sleep_mask', category: 'sleep', it: 'Cuffia per dormire', en: 'Sleep mask', qty: 1 },
  { id: 'earplugs', category: 'sleep', it: 'Tappi per le orecchie', en: 'Earplugs', qty: 1 },
  { id: 'travel_slippers', category: 'sleep', it: 'Ciabatte da camera', en: 'Slippers', qty: 1 },
  { id: 'sleep_socks', category: 'sleep', it: 'Calzini da letto', en: 'Bed socks', qty: 1, when: ['cold'] },
  { id: 'travel_blanket', category: 'sleep', it: 'Plaid o coperta da viaggio', en: 'Travel blanket', qty: 1, when: ['cold', 'mild'] },
  { id: 'neck_pillow', category: 'sleep', it: 'Cuscino da viaggio', en: 'Travel pillow', qty: 1 },
  { id: 'reading_light', category: 'sleep', it: 'Lampada da lettura portatile', en: 'Clip-on reading light', qty: 1 },
  { id: 'sleep_sack', category: 'sleep', it: 'Sacco lenzuola', en: 'Sleep sheet liner', qty: 1, when: ['trekking', 'mountain'] },

  // ── Trekking e sport ─────────────────────────────────────────────────────
  { id: 'tracksuit', category: 'trekking', it: 'Tuta sportiva', en: 'Tracksuit', qty: 1 },
  { id: 'sport_shoes', category: 'trekking', it: 'Scarpe sportive', en: 'Sports shoes', qty: 1 },
  { id: 'sport_socks', category: 'trekking', it: 'Calze sportive', en: 'Sports socks', qty: 2 },
  { id: 'long_socks', category: 'trekking', it: 'Calzettoni', en: 'Knee-high socks', qty: 2, when: ['cold', 'trekking', 'mountain'] },
  { id: 'trekking_shoes', category: 'trekking', it: 'Scarpe da trekking', en: 'Trekking shoes', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'hiking_boots', category: 'trekking', it: 'Scarponi da trekking', en: 'Hiking boots', qty: 1, when: ['mountain', 'trekking'] },
  { id: 'trekking_socks', category: 'trekking', it: 'Calze da trekking (lana merino)', en: 'Trekking socks (merino wool)', qty: 2, when: ['trekking', 'mountain'] },
  { id: 'trekking_pants', category: 'trekking', it: 'Pantaloni da trekking', en: 'Trekking trousers', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'convertible_pants', category: 'trekking', it: 'Pantaloni trasformabili (con zip)', en: 'Convertible zip-off trousers', qty: 1, when: ['trekking'] },
  { id: 'tech_tshirts', category: 'trekking', it: 'Magliette tecniche traspiranti', en: 'Moisture-wicking T-shirts', qty: 2, when: ['trekking', 'mountain'] },
  { id: 'base_layer', category: 'trekking', it: 'Strato termico / maglia tecnica', en: 'Thermal base layer', qty: 1, when: ['trekking', 'mountain', 'cold'] },
  { id: 'fleece', category: 'trekking', it: 'Pile o strato intermedio', en: 'Fleece or mid-layer', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'shell_jacket', category: 'trekking', it: 'Giacca impermeabile da trekking', en: 'Waterproof shell jacket', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'ski_gear', category: 'trekking', it: 'Guanti e occhiali da sci', en: 'Ski gloves and goggles', qty: 1, when: ['snow'] },
  { id: 'trekking_poles', category: 'trekking', it: 'Bastoncini da trekking', en: 'Trekking poles', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'trekking_backpack', category: 'trekking', it: 'Zaino da trekking (30–40 L)', en: 'Trekking backpack (30–40 L)', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'backpack_rain_cover', category: 'trekking', it: 'Copri-zaino impermeabile', en: 'Backpack rain cover', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'headlamp', category: 'trekking', it: 'Torcia frontale', en: 'Headlamp', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'water_bladder', category: 'trekking', it: 'Sacca idrica o borraccia', en: 'Water bladder or bottle', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'trail_snacks', category: 'trekking', it: 'Barrette e snack energetici', en: 'Energy bars and trail snacks', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'electrolytes', category: 'trekking', it: 'Sali minerali / integratori', en: 'Electrolytes', qty: 1, when: ['trekking', 'mountain', 'warm'] },
  { id: 'blister_plasters', category: 'trekking', it: 'Cerotti per vesciche', en: 'Blister plasters', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'map_compass', category: 'trekking', it: 'Mappa e bussola', en: 'Map and compass', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'dry_bag', category: 'trekking', it: 'Sacco stagno', en: 'Dry bag', qty: 1, when: ['trekking', 'beach'] },
  { id: 'whistle', category: 'trekking', it: 'Fischietto di emergenza', en: 'Emergency whistle', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'emergency_blanket', category: 'trekking', it: 'Coperta termica di emergenza', en: 'Emergency blanket', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'trekking_gloves', category: 'trekking', it: 'Guanti da trekking', en: 'Trekking gloves', qty: 1, when: ['trekking', 'mountain', 'cold'] },
  { id: 'neck_gaiter', category: 'trekking', it: 'Scaldacollo (buff)', en: 'Neck gaiter (buff)', qty: 1, when: ['trekking', 'mountain', 'cold'] },
  { id: 'quick_dry_towel', category: 'trekking', it: 'Asciugamano in microfibra', en: 'Quick-dry microfiber towel', qty: 1, when: ['trekking', 'beach'] },
  { id: 'swim_goggles', category: 'trekking', it: 'Occhialini da mare o piscina', en: 'Swim goggles', qty: 1, when: ['beach'] },
  { id: 'snorkel', category: 'trekking', it: 'Maschera e boccaglio', en: 'Snorkel mask', qty: 1, when: ['beach'] },

  // ── Bagno e igiene ───────────────────────────────────────────────────────
  { id: 'toothbrush', category: 'toiletries', it: 'Spazzolino', en: 'Toothbrush', qty: 1 },
  { id: 'toothpaste', category: 'toiletries', it: 'Dentifricio', en: 'Toothpaste', qty: 1 },
  { id: 'floss', category: 'toiletries', it: 'Filo interdentale', en: 'Dental floss', qty: 1 },
  { id: 'mouthwash', category: 'toiletries', it: 'Collutorio (formato viaggio)', en: 'Mouthwash (travel size)', qty: 1 },
  { id: 'soap', category: 'toiletries', it: 'Sapone', en: 'Soap', qty: 1 },
  { id: 'shower_gel', category: 'toiletries', it: 'Bagnoschiuma', en: 'Shower gel', qty: 1 },
  { id: 'shampoo', category: 'toiletries', it: 'Shampoo', en: 'Shampoo', qty: 1 },
  { id: 'conditioner', category: 'toiletries', it: 'Balsamo per capelli', en: 'Conditioner', qty: 1 },
  { id: 'deodorant', category: 'toiletries', it: 'Deodorante', en: 'Deodorant', qty: 1 },
  { id: 'hairbrush', category: 'toiletries', it: 'Spazzola per capelli', en: 'Hairbrush', qty: 1 },
  { id: 'comb', category: 'toiletries', it: 'Pettine', en: 'Comb', qty: 1 },
  { id: 'hair_ties', category: 'toiletries', it: 'Elastici e mollette per capelli', en: 'Hair ties and clips', qty: 1 },
  { id: 'hairdryer', category: 'toiletries', it: 'Asciugacapelli da viaggio', en: 'Travel hairdryer', qty: 1 },
  { id: 'hair_styler', category: 'toiletries', it: 'Piastra o arricciacapelli', en: 'Hair straightener or curler', qty: 1 },
  { id: 'razor', category: 'toiletries', it: 'Rasoio', en: 'Razor', qty: 1 },
  { id: 'shaving_foam', category: 'toiletries', it: 'Schiuma o gel da barba', en: 'Shaving foam or gel', qty: 1 },
  { id: 'aftershave', category: 'toiletries', it: 'Dopobarba', en: 'Aftershave', qty: 1 },
  { id: 'face_cleanser', category: 'toiletries', it: 'Detergente viso', en: 'Face cleanser', qty: 1 },
  { id: 'makeup_remover', category: 'toiletries', it: 'Struccante', en: 'Makeup remover', qty: 1 },
  { id: 'cotton_pads', category: 'toiletries', it: 'Dischetti di cotone', en: 'Cotton pads', qty: 1 },
  { id: 'cotton_swabs', category: 'toiletries', it: 'Cotton fioc', en: 'Cotton swabs', qty: 1 },
  { id: 'skincare', category: 'toiletries', it: 'Crema idratante e prodotti viso', en: 'Moisturiser and skincare', qty: 1 },
  { id: 'body_lotion', category: 'toiletries', it: 'Crema corpo', en: 'Body lotion', qty: 1 },
  { id: 'hand_cream', category: 'toiletries', it: 'Crema mani', en: 'Hand cream', qty: 1 },
  { id: 'foot_cream', category: 'toiletries', it: 'Crema piedi', en: 'Foot cream', qty: 1, when: ['trekking', 'mountain', 'warm'] },
  { id: 'anti_chafe', category: 'toiletries', it: 'Crema anti-sfregamento', en: 'Anti-chafe balm', qty: 1, when: ['trekking', 'warm', 'beach'] },
  { id: 'makeup', category: 'toiletries', it: 'Trucchi (set essenziale)', en: 'Makeup (essential kit)', qty: 1 },
  { id: 'perfume', category: 'toiletries', it: 'Profumo o eau de toilette', en: 'Perfume or eau de toilette', qty: 1 },
  { id: 'pocket_mirror', category: 'toiletries', it: 'Specchietto da borsa', en: 'Pocket mirror', qty: 1 },
  { id: 'nail_clipper', category: 'toiletries', it: 'Tagliaunghie e limetta', en: 'Nail clipper and file', qty: 1 },
  { id: 'tweezers', category: 'toiletries', it: 'Pinzetta', en: 'Tweezers', qty: 1 },
  { id: 'small_scissors', category: 'toiletries', it: 'Forbicine', en: 'Small scissors', qty: 1 },
  { id: 'contact_lenses', category: 'toiletries', it: 'Lenti a contatto, soluzione e portalenti', en: 'Contact lenses, solution and case', qty: 1 },
  { id: 'glasses', category: 'toiletries', it: 'Occhiali da vista (o lenti di scorta)', en: 'Glasses (or spare contacts)', qty: 1 },
  { id: 'sunscreen', category: 'toiletries', it: 'Crema solare', en: 'Sunscreen', qty: 1, when: ['warm', 'beach', 'mountain', 'mild'] },
  { id: 'aftersun', category: 'toiletries', it: 'Doposole', en: 'After-sun lotion', qty: 1, when: ['warm', 'beach'] },
  { id: 'lip_balm', category: 'toiletries', it: 'Burrocacao', en: 'Lip balm', qty: 1, when: ['warm', 'cold', 'mountain'] },
  { id: 'insect_repellent', category: 'toiletries', it: 'Repellente per insetti', en: 'Insect repellent', qty: 1, when: ['warm', 'beach', 'mountain', 'trekking'] },
  { id: 'sanitizer', category: 'toiletries', it: 'Gel igienizzante', en: 'Hand sanitiser', qty: 1 },
  { id: 'wet_wipes', category: 'toiletries', it: 'Salviette umidificate', en: 'Wet wipes', qty: 1 },
  { id: 'tissues', category: 'toiletries', it: 'Fazzoletti di carta', en: 'Tissues', qty: 1 },
  { id: 'menstrual_products', category: 'toiletries', it: 'Prodotti per il ciclo mestruale', en: 'Menstrual products', qty: 1 },
  { id: 'laundry_detergent', category: 'toiletries', it: 'Detersivo da viaggio (fogli o bustine)', en: 'Travel laundry detergent (sheets or sachets)', qty: 1 },
  { id: 'toilet_paper', category: 'toiletries', it: 'Carta igienica (rotolo da viaggio)', en: 'Travel toilet paper roll', qty: 1 },

  // ── Salute ───────────────────────────────────────────────────────────────
  { id: 'meds', category: 'health', it: 'Medicine personali', en: 'Personal medication', qty: 1 },
  { id: 'prescriptions', category: 'health', it: 'Ricette e referti medici', en: 'Prescriptions and medical records', qty: 1 },
  { id: 'first_aid', category: 'health', it: 'Kit primo soccorso (cerotti, garze, disinfettante)', en: 'First-aid kit (plasters, gauze, antiseptic)', qty: 1 },
  { id: 'painkillers', category: 'health', it: 'Antidolorifici / antipiretici', en: 'Painkillers / fever reducers', qty: 1 },
  { id: 'plasters', category: 'health', it: 'Cerotti assortiti', en: 'Assorted plasters', qty: 1 },
  { id: 'thermometer', category: 'health', it: 'Termometro', en: 'Thermometer', qty: 1 },
  { id: 'antihistamine', category: 'health', it: 'Antistaminico (allergie)', en: 'Antihistamine (allergies)', qty: 1 },
  { id: 'vitamins', category: 'health', it: 'Vitamine e integratori', en: 'Vitamins and supplements', qty: 1 },
  { id: 'eye_drops', category: 'health', it: 'Collirio', en: 'Eye drops', qty: 1 },
  { id: 'masks', category: 'health', it: 'Mascherine FFP2', en: 'FFP2 masks', qty: 1 },
  { id: 'motion_sickness', category: 'health', it: 'Rimedi per il mal di movimento', en: 'Motion sickness remedies', qty: 1 },
  { id: 'throat_lozenges', category: 'health', it: 'Pastiglie per la gola', en: 'Throat lozenges', qty: 1, when: ['cold', 'mild'] },
  { id: 'rehydration', category: 'health', it: 'Sali reidratanti', en: 'Rehydration salts', qty: 1, when: ['warm', 'beach', 'trekking'] },
  { id: 'bite_cream', category: 'health', it: 'Crema per punture di insetti', en: 'Insect bite cream', qty: 1, when: ['warm', 'beach', 'mountain', 'trekking'] },

  // ── Bagaglio ─────────────────────────────────────────────────────────────
  { id: 'backpack', category: 'bag', it: 'Zaino giornaliero', en: 'Day backpack', qty: 1 },
  { id: 'day_bag', category: 'bag', it: 'Borsa o marsupio', en: 'Bag or bum bag', qty: 1 },
  { id: 'folding_backpack', category: 'bag', it: 'Zaino pieghevole', en: 'Foldable backpack', qty: 1 },
  { id: 'duffel_bag', category: 'bag', it: 'Borsone', en: 'Duffel bag', qty: 1 },
  { id: 'packing_cubes', category: 'bag', it: 'Sacchetti o organizer per la valigia', en: 'Packing cubes or bags', qty: 1 },
  { id: 'shoe_bags', category: 'bag', it: 'Sacchetti per scarpe', en: 'Shoe bags', qty: 2 },
  { id: 'toiletry_bag', category: 'bag', it: 'Beauty case o bustina da bagno', en: 'Toiletry bag', qty: 1 },
  { id: 'cable_organizer', category: 'bag', it: 'Organizer per cavi e caricatori', en: 'Cable and charger organizer', qty: 1 },
  { id: 'padlock', category: 'bag', it: 'Lucchetto TSA', en: 'TSA padlock', qty: 1 },
  { id: 'luggage_tags', category: 'bag', it: 'Etichette bagaglio', en: 'Luggage tags', qty: 2 },
  { id: 'luggage_scale', category: 'bag', it: 'Bilancia da valigia', en: 'Luggage scale', qty: 1 },
  { id: 'luggage_strap', category: 'bag', it: 'Cinghia o nastro per bagaglio', en: 'Luggage strap', qty: 1 },
  { id: 'laundry_bag', category: 'bag', it: 'Sacca per il bucato', en: 'Laundry bag', qty: 1 },
  { id: 'clothesline', category: 'bag', it: 'Cordicella per lavare i panni', en: 'Travel clothesline', qty: 1 },
  { id: 'clothes_pegs', category: 'bag', it: 'Mollette da bucato', en: 'Clothes pegs', qty: 1 },
  { id: 'sink_plug', category: 'bag', it: 'Tappo universale per lavandino', en: 'Universal sink plug', qty: 1 },
  { id: 'water_bottle', category: 'bag', it: 'Borraccia pieghevole', en: 'Foldable water bottle', qty: 1 },
  { id: 'reusable_bag', category: 'bag', it: 'Borsa riutilizzabile', en: 'Reusable bag', qty: 1 },

  // ── Varie ────────────────────────────────────────────────────────────────
  { id: 'snacks', category: 'misc', it: 'Snack per il viaggio', en: 'Travel snacks', qty: 1 },
  { id: 'book', category: 'misc', it: 'Libro o e-reader', en: 'Book or e-reader', qty: 1 },
  { id: 'notebook', category: 'misc', it: 'Quaderno e appunti', en: 'Notebook', qty: 1 },
  { id: 'pen', category: 'misc', it: 'Penna', en: 'Pen', qty: 1 },
  { id: 'phrasebook', category: 'misc', it: 'Frasario o dizionario offline', en: 'Phrasebook or offline dictionary', qty: 1 },
  { id: 'playing_cards', category: 'misc', it: 'Carte da gioco', en: 'Playing cards', qty: 1 },
  { id: 'zip_bags', category: 'misc', it: 'Sacchetti richiudibili (zip)', en: 'Resealable zip bags', qty: 1 },
  { id: 'tape', category: 'misc', it: 'Nastro adesivo telato', en: 'Duct tape', qty: 1 },
  { id: 'sewing_kit', category: 'misc', it: 'Kit da cucito', en: 'Sewing kit', qty: 1 },
  { id: 'corkscrew', category: 'misc', it: 'Cavatappi', en: 'Corkscrew', qty: 1 },
  { id: 'folding_cutlery', category: 'misc', it: 'Posate pieghevoli', en: 'Foldable cutlery', qty: 1, when: ['trekking', 'mountain'] },
  { id: 'travel_mug', category: 'misc', it: 'Tazza termica pieghevole', en: 'Collapsible travel mug', qty: 1 },
  { id: 'doorstop', category: 'misc', it: 'Cuneo per porta (sicurezza in hotel)', en: 'Door wedge (hotel security)', qty: 1 },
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
const TREKKING_WORDS = ['trekking', 'trek', 'cammino', 'sentiero', 'sentieri', 'hiking', 'escursionismo', 'via francigena', 'camino', 'kilimanjaro', 'mont blanc', 'gr20', 'parco nazionale', 'appennini', 'gran sasso', 'majella', 'pollino', 'sila', 'gargano'];
const SNOW_WORDS = ['sci', 'ski', 'neve', 'cervinia', 'livigno'];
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
  let season: 'warm' | 'cold' | 'mild';
  if (shifted >= 5 && shifted <= 8) season = 'warm';
  else if (shifted === 11 || shifted <= 1) season = 'cold';
  else season = 'mild';
  active.add(season);
  const dest = trip.destination.toLocaleLowerCase('it-IT');
  const mountain = MOUNTAIN_WORDS.some((word) => dest.includes(word));
  if (BEACH_WORDS.some((word) => dest.includes(word))) active.add('beach');
  if (mountain) active.add('mountain');
  if (TREKKING_WORDS.some((word) => dest.includes(word))) active.add('trekking');
  if ((mountain && season === 'cold') || SNOW_WORDS.some((word) => dest.includes(word))) active.add('snow');
  return active;
}

/** Voci della valigia suggerite per il viaggio, già filtrate per stagione e destinazione. */
export function suggestPackingItems(
  trip: Pick<Trip, 'destination' | 'startDate' | 'endDate'> & { travelers?: number },
  locale: Locale = 'it',
  now: Date = new Date(),
): PackingSuggestion[] {
  const en = locale === 'en';
  const conditions = seasonConditions(trip, now);
  const days = tripDays(trip);
  const travelers = Math.min(20, Math.max(1, Math.round(Number(trip.travelers)) || 1));
  const categories = new Map(PACKING_CATEGORIES.map((c) => [c.id, en ? c.en : c.it]));
  const out: PackingSuggestion[] = [];
  for (const entry of CATALOG) {
    if (entry.when && !entry.when.some((condition) => conditions.has(condition))) continue;
    let qty: string | undefined;
    if (entry.qty === 'days') qty = String(Math.min(Math.max(days, 2), 7) * travelers);
    else if (typeof entry.qty === 'number') qty = String(entry.qty * travelers);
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

function catalogSuggestion(id: string, locale: Locale, quantity = 1): PackingSuggestion | null {
  const entry = CATALOG.find((e) => e.id === id);
  if (!entry) return null;
  const en = locale === 'en';
  const category = PACKING_CATEGORIES.find((c) => c.id === entry.category);
  return {
    catalogId: entry.id,
    title: en ? entry.en : entry.it,
    category: category ? (en ? category.en : category.it) : entry.category,
    categoryId: entry.category,
    ...(quantity !== 1 ? { qty: String(quantity) } : {}),
  };
}

/**
 * Voci extra da aggiungere alla valigia in base alle previsioni meteo (F9):
 * pioggia → ombrello e giacca impermeabile; freddo → cappotto e sciarpa; caldo → crema solare.
 * Restituisce solo le voci del catalogo pertinenti, senza duplicati.
 */
export function weatherPackingExtras(
  days: Pick<WeatherDay, 'tMax' | 'tMin' | 'precipitation'>[] | null | undefined,
  locale: Locale = 'it',
  travelers = 1,
): PackingSuggestion[] {
  if (!days || days.length === 0) return [];
  const people = Math.min(20, Math.max(1, Math.round(Number(travelers)) || 1));
  const ids: string[] = [];
  if (days.some((d) => (d.precipitation ?? 0) >= 50)) ids.push('umbrella', 'rain_jacket');
  if (days.some((d) => d.tMin <= 5)) ids.push('warm_coat', 'scarf');
  if (days.some((d) => d.tMax >= 28)) ids.push('sunscreen');
  const out: PackingSuggestion[] = [];
  for (const id of ids) {
    const suggestion = catalogSuggestion(id, locale, people);
    if (suggestion) out.push(suggestion);
  }
  return out;
}
