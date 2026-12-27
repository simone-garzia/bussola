import {
  SECTION_TEMPLATES,
  applyOperations,
  getTemplate,
  isDefaultSectionTitle,
  newId,
  sectionDisplayTitle,
  type Item,
  type Locale,
  type Operation,
  type Section,
  type SectionType,
  type Trip,
} from '@bussola/core';

export interface DemoResult {
  reply: string;
  operations: Operation[];
}

const SECTION_ALIASES: Record<Exclude<SectionType, 'custom'>, string[]> = {
  flights: ['voli', 'volo', 'flights', 'aerei', 'aereo'],
  lodging: ['pernottamenti', 'pernottamento', 'hotel', 'alloggi', 'alloggio', 'dormire', 'lodging', 'b&b', 'bnb'],
  transport: ['spostamenti', 'spostamento', 'trasporti', 'trasporto', 'transport', 'treni', 'treno'],
  food: ['cibo', 'mangiare', 'food', 'ristoranti', 'ristorante', 'cucina'],
  tickets: ['prenotazioni', 'prenotazione', 'visite', 'visita', 'biglietti', 'biglietto', 'attivita', 'tickets', 'ingressi', 'musei', 'museo'],
  inventory: ['inventario', 'valigia', 'checklist', 'bagaglio', 'inventory'],
  notes: ['note', 'nota', 'appunti', 'notes'],
};

const ACCENTS: Record<string, string> = {
  à: 'a', á: 'a', â: 'a', ä: 'a', è: 'e', é: 'e', ê: 'e', ë: 'e', ì: 'i', í: 'i', î: 'i', ï: 'i',
  ò: 'o', ó: 'o', ô: 'o', ö: 'o', ù: 'u', ú: 'u', û: 'u', ü: 'u', ç: 'c', ñ: 'n',
};

/** Minuscolo senza accenti, mantenendo la stessa lunghezza (gli indici restano allineati). */
function fold(value: string): string {
  let out = '';
  for (const ch of value) {
    const lower = ch.toLowerCase();
    out += ACCENTS[lower] ?? (lower.length === 1 ? lower : ch);
  }
  return out;
}

function cleanTitle(raw: string, locale: Locale = 'it'): string {
  let t = raw.trim().replace(/[.!?;,:]+$/g, '').trim();
  if (locale === 'en') {
    t = t.replace(/^(?:a|an|the|my|some)\s+/i, '').trim();
  } else {
    t = t.replace(/^(?:un|uno|una|il|lo|la|i|gli|le|dei|degli|delle|l')\s*/i, '').trim();
  }
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Testo originale (con accenti e maiuscole) corrispondente a un gruppo del match su testo foldato. */
function grab(clean: string, match: RegExpMatchArray, group: number): string {
  const value = match[group] ?? '';
  const offset = match[0].indexOf(value);
  if (offset < 0) return value;
  const start = (match.index ?? 0) + offset;
  return clean.slice(start, start + value.length);
}

function typeForAlias(target: string): SectionType | null {
  const t = fold(target).trim();
  for (const [type, aliases] of Object.entries(SECTION_ALIASES) as [Exclude<SectionType, 'custom'>, string[]][]) {
    if (aliases.includes(t)) return type;
  }
  return null;
}

function firstSectionOfType(trip: Trip, type: SectionType): Section | undefined {
  return trip.sections.find((s) => s.type === type);
}

function matchInventoryItem(section: Section, rawQuery: string, locale: Locale = 'it'): Item | null {
  const folded = fold(rawQuery);
  const q = (locale === 'en' ? folded.replace(/^(?:the|a|an|my)\s+/, '') : folded.replace(/^(?:il|lo|la|i|gli|le|l')\s*/, '')).trim();
  if (!q) return null;
  const qTokens = q.split(/[^a-z0-9]+/).filter(Boolean);
  let best: Item | null = null;
  let bestScore = 0;
  for (const item of section.items) {
    const t = fold(item.title);
    let score = 0;
    if (t === q) score = 1;
    else if (t.includes(q) || q.includes(t)) score = 0.85;
    else if (qTokens.length) {
      const tTokens = t.split(/[^a-z0-9]+/).filter(Boolean);
      const hits = qTokens.filter((tok) => tTokens.some((tt) => tt === tok || (tok.length >= 4 && (tt.startsWith(tok) || tok.startsWith(tt))))).length;
      score = (hits / qTokens.length) * 0.8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return bestScore >= 0.6 ? best : null;
}

function summary(trip: Trip): string {
  if (!trip.sections.length) {
    return 'Il viaggio non ha ancora sezioni. Creane una con «crea sezione cibo» oppure aggiungi qualcosa con «aggiungi in valigia passaporto».';
  }
  const lines: string[] = [`Ecco la situazione di «${trip.name}»:`];
  for (const section of trip.sections) {
    if (!section.items.length) {
      lines.push(`• ${section.icon} ${section.title}: ancora vuota`);
    } else if (section.type === 'inventory') {
      const done = section.items.filter((i) => i.done).length;
      lines.push(`• ${section.icon} ${section.title}: ${done}/${section.items.length} pronti`);
    } else {
      lines.push(`• ${section.icon} ${section.title}: ${section.items.length} ${section.items.length === 1 ? 'elemento' : 'elementi'}`);
    }
  }
  const inventory = firstSectionOfType(trip, 'inventory');
  if (inventory) {
    const missing = inventory.items.filter((i) => !i.done);
    if (!inventory.items.length) {
      lines.push('La checklist è vuota: aggiungi qualcosa con «aggiungi in valigia …».');
    } else if (!missing.length) {
      lines.push('La valigia è completa, hai spuntato tutto! 🎉');
    } else {
      const names = missing.slice(0, 10).map((i) => `«${i.title}»`).join(', ');
      lines.push(`Mancano ancora ${missing.length} ${missing.length === 1 ? 'cosa' : 'cose'} in valigia: ${names}${missing.length > 10 ? ', …' : ''}.`);
    }
  }
  return lines.join('\n');
}

const HELP_TEXT =
  'Sono l’assistente di Bussola in modalità demo (nessun modello AI collegato). Posso già gestire l’itinerario con questi comandi:\n' +
  '• «aggiungi in valigia passaporto, occhiali e crema solare»\n' +
  '• «segna il passaporto come fatto» oppure «ho messo il passaporto in valigia»\n' +
  '• «aggiungi cena al ristorante Da Mario alla sezione cibo»\n' +
  '• «aggiungi una nota: ricordarsi l’adattatore»\n' +
  '• «crea sezione regali»\n' +
  '• «cosa manca?» per il riepilogo del viaggio\n' +
  'Per consigli su misura e richieste in linguaggio naturale collega un modello AI al server (imposta AI_API_KEY nel file .env del server).';

function reply(text: string, operations: Operation[] = []): DemoResult {
  return { reply: text, operations };
}

/**
 * Assistente demo deterministico: funziona senza chiave API e senza rete.
 * Interpreta i comandi più comuni in italiano e produce operazioni sul viaggio.
 */
export function runDemoAssistant(input: { trip: Trip; message: string; now?: Date; locale?: Locale }): DemoResult {
  const nowDate = input.now ?? new Date();
  if (input.locale === 'en') {
    return runEnglishDemoAssistant({ trip: input.trip, message: input.message, now: nowDate });
  }
  const nowIso = nowDate.toISOString();
  const clean = input.message.replace(/\s+/g, ' ').trim();
  const text = fold(clean);

  let state = input.trip;
  const ops: Operation[] = [];
  const run = (op: Operation): boolean => {
    const res = applyOperations(state, [op], nowIso);
    if (res.applied.length === 1) {
      state = res.trip;
      ops.push(op);
      return true;
    }
    return false;
  };

  if (!text) return reply(HELP_TEXT);

  const ensureSection = (type: SectionType): { section: Section; created: boolean } => {
    const existing = firstSectionOfType(state, type);
    if (existing) return { section: existing, created: false };
    const template = SECTION_TEMPLATES[type];
    const op: Operation = {
      op: 'addSection',
      section: { id: newId('sec'), type, title: template.title, icon: template.icon },
    };
    run(op);
    return { section: firstSectionOfType(state, type) as Section, created: true };
  };

  // 1) Aiuto / saluto esplicito
  if (/^(?:aiuto|help|cosa sai fare|come funzioni|chi sei|cosa puoi fare)\b/.test(text) || /^(?:ciao|salve|buongiorno|buonasera|hey)\b/.test(text) && text.split(' ').length <= 3) {
    return reply(HELP_TEXT);
  }

  // 2) Riepilogo / cosa manca
  if (!/\b(?:aggiungi|metti|inserisci|crea|segna|spunta|annota|ho messo|ho gia)\b/.test(text) &&
      /(?:cosa manca|cosa devo|cosa portare|cosa mettere|checklist|riepilogo|riassunto|situazione|a che punto|come siamo|riepiloga|valigia)/.test(text)) {
    return reply(summary(state));
  }

  // 3) Spunta un elemento dell'inventario
  let target: string | null = null;
  let m: RegExpMatchArray | null;
  if ((m = /^(?:segna|spunta|metti|imposta|considera) (.+?) come (?:fatto|fatta|fatti|fatte|pronto|pronta|pronti|pronte|preso|presa|presi|prese|in valigia)$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if ((m = /^(?:segna|spunta|metti) come (?:fatto|fatta|pronto|pronta|preso|presa|pronti|pronte) (.+)$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if ((m = /^(?:ho )?(?:gia )?(?:messo|messa|messi|messe|preso|presa|presi|prese|preparato|preparata|preparati|preparate|caricato|caricata|caricati|caricate) (.+?)(?: (?:in|nella|nello) (?:valigia|zaino|borsa|checklist))?$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if (!/\bcome\b/.test(text) && (m = /^(?:segna|spunta) (.+)$/.exec(text))) {
    target = grab(clean, m, 1);
  }
  if (target) {
    const inventory = firstSectionOfType(state, 'inventory');
    if (!inventory) {
      return reply('Non c’è ancora una sezione Inventario. Aggiungi prima qualcosa con «aggiungi in valigia …».');
    }
    const item = matchInventoryItem(inventory, target);
    if (!item) {
      return reply(`Non trovo «${cleanTitle(target)}» nella checklist. Se vuoi aggiungerlo scrivi «aggiungi in valigia ${cleanTitle(target)}».`);
    }
    if (item.done) {
      return reply(`«${item.title}» è già segnato come pronto ✓`);
    }
    const ok = run({ op: 'updateItem', sectionId: inventory.id, itemId: item.id, patch: { done: true } });
    if (!ok) return reply('Non sono riuscito ad aggiornare la checklist. Riprova.');
    const updated = firstSectionOfType(state, 'inventory') as Section;
    const done = updated.items.filter((i) => i.done).length;
    const left = updated.items.length - done;
    return reply(
      left === 0
        ? `Fatto! «${item.title}» è pronto. La valigia è completa: ${done}/${updated.items.length} 🎉`
        : `Fatto! «${item.title}» è pronto. In valigia: ${done}/${updated.items.length} (mancano ancora ${left}).`,
      ops,
    );
  }

  // 4) Aggiungi elementi alla checklist / valigia
  if ((m = /^(?:aggiungi|metti|inserisci|ricordami di (?:mettere|portare)?) (?:in valigia|alla checklist|nella checklist|nella lista|nella valigia) (.+)$/.exec(text)) ||
      (m = /^(?:aggiungi|metti|inserisci) (.+?) (?:in valigia|alla checklist|nella checklist|nella valigia)$/.exec(text))) {
    const rawItems = grab(clean, m, 1);
    const items = rawItems
      .split(/\s*,\s*|\s*;\s*|\s+e\s+/)
      .map((s) => cleanTitle(s))
      .filter((s) => s.length >= 2 && s.length <= 100)
      .slice(0, 15);
    if (!items.length) {
      return reply('Dimmi cosa aggiungere alla checklist, ad esempio «aggiungi in valigia passaporto e spazzolino».');
    }
    const { section, created } = ensureSection('inventory');
    const added: string[] = [];
    for (const title of items) {
      const op: Operation = { op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title, fields: {} } };
      if (run(op)) added.push(title);
    }
    const updated = firstSectionOfType(state, 'inventory') as Section;
    const done = updated.items.filter((i) => i.done).length;
    const prefix = created ? 'Ho creato la sezione Inventario. ' : '';
    return reply(
      `${prefix}Ho aggiunto alla checklist: ${added.map((t) => `«${t}»`).join(', ')}. In valigia: ${done}/${updated.items.length}.`,
      ops,
    );
  }

  // 5) Crea una sezione
  if ((m = /^(?:crea|aggiungi|nuova) (?:una )?(?:nuova )?sezione(?: (?:chiamata|di|per))? (.+)$/.exec(text))) {
    const rawName = cleanTitle(grab(clean, m, 1));
    if (!rawName) return reply('Che nome vuoi dare alla nuova sezione? Ad esempio «crea sezione regali».');
    const aliasType = typeForAlias(rawName);
    const existing = state.sections.find((s) => fold(s.title) === fold(rawName) || (aliasType && s.type === aliasType));
    if (existing) {
      return reply(`La sezione «${existing.title}» esiste già. Puoi aggiungerci qualcosa con «aggiungi … alla sezione ${existing.title.toLowerCase()}».`);
    }
    const type: SectionType = aliasType ?? 'custom';
    const template = SECTION_TEMPLATES[type];
    const title = type === 'custom' ? rawName.slice(0, 60) : template.title;
    const icon = type === 'custom' ? '📌' : template.icon;
    const ok = run({ op: 'addSection', section: { id: newId('sec'), type, title, icon } });
    if (!ok) return reply('Non sono riuscito a creare la sezione. Riprova.');
    return reply(
      `Sezione «${title}» creata. Ora puoi aggiungerci elementi con «aggiungi … alla sezione ${title.toLowerCase()}».`,
      ops,
    );
  }

  // 6) Aggiungi una nota
  if ((m = /^(?:aggiungi|annota|scrivi|ricordami(?: di)?) (?:una )?(?:nota|appunto)(?::| che)? (.+)$/.exec(text)) ||
      (m = /^(?:nota|appunto): (.+)$/.exec(text))) {
    const note = grab(clean, m, 1).trim();
    const { section, created } = ensureSection('notes');
    const shortTitle = note.length > 60 ? `${note.slice(0, 57).trimEnd()}…` : note;
    const titledNote = shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);
    const ok = run({
      op: 'addItem',
      sectionId: section.id,
      item: { id: newId('itm'), title: titledNote, notes: note, fields: {} },
    });
    if (!ok) return reply('Non sono riuscito ad aggiungere la nota. Riprova.');
    return reply(`${created ? 'Ho creato la sezione Note. ' : ''}Nota aggiunta in «${section.title}».`, ops);
  }

  // 7) Aggiungi un elemento a una sezione: "aggiungi <titolo> alla sezione <nome>"
  const separators = [' alla sezione ', ' nella sezione ', ' nello sezione ', ' alla voce ', ' nella lista ', ' alla ', ' nella ', ' nello ', ' negli ', ' alle ', ' agli ', ' nel ', ' nei ', ' al ', ' ai ', ' tra '];
  let bestIdx = -1;
  let bestSep = '';
  for (const sep of separators) {
    const idx = text.lastIndexOf(sep);
    if (idx > bestIdx || (idx === bestIdx && idx >= 0 && sep.length > bestSep.length)) {
      bestIdx = idx;
      bestSep = sep;
    }
  }
  if (/^(?:aggiungi|inserisci|metti|annota|ricordami di) /.test(text) && bestIdx > 0) {
    const rawTitle = clean.slice(0, bestIdx);
    const rawTarget = clean.slice(bestIdx + bestSep.length);
    const title = rawTitle.replace(/^(?:aggiungi|inserisci|metti|annota|ricordami di)\s+/i, '').trim();
    const cleanedTitle = cleanTitle(title);
    const targetName = rawTarget.replace(/^sezione\s+/i, '').trim();
    const foldedTarget = fold(targetName);

    if (!cleanedTitle || cleanedTitle.length > 120 || !targetName) {
      return reply(HELP_TEXT);
    }

    let section = state.sections.find((s) => {
      const t = fold(s.title);
      return t === foldedTarget || foldedTarget === t.replace(/ /g, '') || foldedTarget.includes(t) || t.includes(foldedTarget);
    });
    let createdSection = false;
    if (!section) {
      const type = typeForAlias(targetName);
      if (type) {
        const ensured = ensureSection(type);
        section = ensured.section;
        createdSection = ensured.created;
      }
    }
    if (!section) {
      const available = state.sections.map((s) => `«${s.title}»`).join(', ') || 'nessuna';
      return reply(
        `Non trovo la sezione «${targetName}». Sezioni disponibili: ${available}. Puoi crearne una con «crea sezione ${targetName}».`,
      );
    }

    if (section.type === 'inventory') {
      const ok = run({ op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title: cleanedTitle, fields: {} } });
      if (!ok) return reply('Non sono riuscito ad aggiungere l’elemento. Riprova.');
      return reply(`${createdSection ? 'Ho creato la sezione Inventario. ' : ''}Aggiunto «${cleanedTitle}» alla checklist.`, ops);
    }

    const ok = run({ op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title: cleanedTitle, fields: {} } });
    if (!ok) return reply('Non sono riuscito ad aggiungere l’elemento. Riprova.');
    return reply(
      `${createdSection ? `Ho creato la sezione «${section.title}». ` : ''}Aggiunto «${cleanedTitle}» in ${section.title}.`,
      ops,
    );
  }

  // 8) Domande generiche: in demo diamo una spiegazione utile.
  if (/\?$/.test(text) || /^(?:cosa|come|dove|quando|perche|chi|quale|quali|quanto|consigli|dammi|suggerisci|mi consigli|posso|vorrei|e possibile)\b/.test(text)) {
    return reply(
      'In modalità demo non ho un modello AI per darti consigli personalizzati. Posso però aggiornare l’itinerario: prova con «aggiungi in valigia …», «aggiungi … alla sezione cibo», «crea sezione …» o «cosa manca?». Per i consigli su misura collega un modello AI al server (AI_API_KEY nel file .env).',
    );
  }

  return reply(`Non ho capito il comando. ${HELP_TEXT}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Assistente demo in inglese (stessi principi, comandi e risposte in inglese)
// ─────────────────────────────────────────────────────────────────────────────

const SECTION_ALIASES_EN: Record<Exclude<SectionType, 'custom'>, string[]> = {
  flights: ['flights', 'flight', 'planes', 'plane'],
  lodging: ['stays', 'stay', 'accommodation', 'accommodations', 'hotels', 'hotel', 'lodging'],
  transport: ['transport', 'transportation', 'trains', 'train', 'getting around'],
  food: ['food', 'restaurants', 'restaurant', 'eat', 'dining'],
  tickets: ['bookings', 'booking', 'visits', 'visit', 'tickets', 'ticket', 'attractions', 'attraction'],
  inventory: ['inventory', 'packing list', 'packing', 'checklist', 'suitcase', 'luggage', 'bag'],
  notes: ['notes', 'note'],
};

function typeForAliasEn(target: string): SectionType | null {
  const t = fold(target).trim();
  for (const [type, aliases] of Object.entries(SECTION_ALIASES_EN) as [Exclude<SectionType, 'custom'>, string[]][]) {
    if (aliases.includes(t)) return type;
  }
  return null;
}

const HELP_TEXT_EN =
  'I am the Bussola assistant in demo mode (no AI model connected). I can already manage your itinerary with commands like:\n' +
  '• “Add adapter and sunglasses to my packing list”\n' +
  '• “Mark the passport as packed” or “I’ve packed the power bank”\n' +
  '• “Add dinner at Da Mario to the food section”\n' +
  '• “Add a note: remember the adapter”\n' +
  '• “Create a gifts section”\n' +
  '• “What’s missing?” for a trip summary\n' +
  'For tailored advice and free-form requests, connect an AI model to the server (set AI_API_KEY in the server .env file).';

function summaryEn(trip: Trip): string {
  if (!trip.sections.length) {
    return 'This trip has no sections yet. Create one with “Create a food section” or add something with “Add a passport to my packing list”.';
  }
  const lines: string[] = [`Here is the situation for “${trip.name}”:`];
  for (const section of trip.sections) {
    const title = sectionDisplayTitle(section, 'en');
    if (!section.items.length) {
      lines.push(`• ${section.icon} ${title}: still empty`);
    } else if (section.type === 'inventory') {
      const done = section.items.filter((i) => i.done).length;
      lines.push(`• ${section.icon} ${title}: ${done}/${section.items.length} packed`);
    } else {
      lines.push(`• ${section.icon} ${title}: ${section.items.length} ${section.items.length === 1 ? 'item' : 'items'}`);
    }
  }
  const inventory = firstSectionOfType(trip, 'inventory');
  if (inventory) {
    const missing = inventory.items.filter((i) => !i.done);
    if (!inventory.items.length) {
      lines.push('Your packing list is empty: add something with “Add … to my packing list”.');
    } else if (!missing.length) {
      lines.push('Your packing list is complete — well done! 🎉');
    } else {
      const names = missing.slice(0, 10).map((i) => `“${i.title}”`).join(', ');
      lines.push(`You still need to pack ${missing.length} ${missing.length === 1 ? 'item' : 'items'}: ${names}${missing.length > 10 ? ', …' : ''}.`);
    }
  }
  return lines.join('\n');
}

function runEnglishDemoAssistant(input: { trip: Trip; message: string; now: Date }): DemoResult {
  const nowIso = input.now.toISOString();
  const clean = input.message.replace(/\s+/g, ' ').trim();
  const text = fold(clean);
  const displayTitle = (section: Section) => sectionDisplayTitle(section, 'en');

  let state = input.trip;
  const ops: Operation[] = [];
  const run = (op: Operation): boolean => {
    const res = applyOperations(state, [op], nowIso, 'en');
    if (res.applied.length === 1) {
      state = res.trip;
      ops.push(op);
      return true;
    }
    return false;
  };
  const ensureSection = (type: SectionType): { section: Section; created: boolean } => {
    const existing = firstSectionOfType(state, type);
    if (existing) return { section: existing, created: false };
    const template = SECTION_TEMPLATES[type];
    run({ op: 'addSection', section: { id: newId('sec'), type, title: template.title, icon: template.icon } });
    return { section: firstSectionOfType(state, type) as Section, created: true };
  };

  if (!text) return reply(HELP_TEXT_EN);

  // 1) Aiuto / saluto
  if (
    /^(?:help|what can you do|how do you work|who are you|what do you do)\b/.test(text) ||
    (/^(?:hello|hi|hey|good morning|good evening)\b/.test(text) && text.split(' ').length <= 3)
  ) {
    return reply(HELP_TEXT_EN);
  }

  // 2) Riepilogo
  if (
    !/\b(?:add|put|mark|check|tick|create|make|new|note|pack|packed)\b/.test(text) &&
    /(?:what(?:'s| is| am i)? missing|what do i (?:still )?need|what should i (?:pack|bring)|packing list|checklist|summary|overview|situation|how(?:'s| is) (?:the )?(?:packing|trip|it going)|what(?:'s| is) left|what(?:'s| is) packed)/.test(text)
  ) {
    return reply(summaryEn(state));
  }

  // 3) Spunta un elemento dell'inventario
  let target: string | null = null;
  let m: RegExpMatchArray | null;
  if ((m = /^(?:mark|check off|tick|set|put) (.+?) (?:as )?(?:done|packed|ready|prepared|in my (?:suitcase|bag|packing list)|in the (?:suitcase|bag))$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if ((m = /^(?:mark|check off|tick|set) (?:as )?(?:done|packed|ready|prepared) (.+)$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if ((m = /^(?:i(?:'ve| have)? )?(?:already )?(?:packed|prepared|loaded|put) (.+?)(?: in (?:my|the) (?:suitcase|bag|packing list))?$/.exec(text))) {
    target = grab(clean, m, 1);
  } else if (!/\bas\b/.test(text) && (m = /^(?:mark|check off|tick) (.+)$/.exec(text))) {
    target = grab(clean, m, 1);
  }
  if (target) {
    const inventory = firstSectionOfType(state, 'inventory');
    if (!inventory) {
      return reply('There is no packing list section yet. Add something first with “Add a passport to my packing list”.');
    }
    const item = matchInventoryItem(inventory, target, 'en');
    if (!item) {
      const label = cleanTitle(target, 'en');
      return reply(`I can't find “${label}” on your packing list. To add it, say “Add ${label} to my packing list”.`);
    }
    if (item.done) return reply(`“${item.title}” is already marked as packed ✓`);
    const ok = run({ op: 'updateItem', sectionId: inventory.id, itemId: item.id, patch: { done: true } });
    if (!ok) return reply('I could not update your packing list. Please try again.');
    const updated = firstSectionOfType(state, 'inventory') as Section;
    const done = updated.items.filter((i) => i.done).length;
    const left = updated.items.length - done;
    return reply(
      left === 0
        ? `Done! “${item.title}” is packed. Your packing list is complete: ${done}/${updated.items.length} 🎉`
        : `Done! “${item.title}” is packed. In your suitcase: ${done}/${updated.items.length} (${left} to go).`,
      ops,
    );
  }

  // 4) Aggiungi alla packing list
  if (
    (m = /^(?:add|put|pack) (.+?) (?:to|in|into) (?:my|the) (?:packing list|checklist|suitcase|luggage|bag)$/.exec(text)) ||
    (m = /^(?:add|put) (?:to|in|into) (?:my|the) (?:packing list|checklist|suitcase|luggage|bag):? (.+)$/.exec(text))
  ) {
    const rawItems = grab(clean, m, 1);
    const items = rawItems
      .split(/\s*,\s*|\s*;\s*|\s+and\s+/)
      .map((s) => cleanTitle(s, 'en'))
      .filter((s) => s.length >= 2 && s.length <= 100)
      .slice(0, 15);
    if (!items.length) return reply('Tell me what to add, for example “Add adapter and sunglasses to my packing list”.');
    const { section, created } = ensureSection('inventory');
    const added: string[] = [];
    for (const title of items) {
      if (run({ op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title, fields: {} } })) added.push(title);
    }
    const updated = firstSectionOfType(state, 'inventory') as Section;
    const done = updated.items.filter((i) => i.done).length;
    return reply(
      `${created ? 'I created the Packing list section. ' : ''}Added to your packing list: ${added.map((t) => `“${t}”`).join(', ')}. In your suitcase: ${done}/${updated.items.length}.`,
      ops,
    );
  }

  // 5) Aggiungi una nota
  if ((m = /^(?:add|write|save) (?:a )?note:? (.+)$/.exec(text)) || (m = /^note: (.+)$/.exec(text))) {
    const note = grab(clean, m, 1).trim();
    const { section, created } = ensureSection('notes');
    const shortTitle = note.length > 60 ? `${note.slice(0, 57).trimEnd()}…` : note;
    const titledNote = shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);
    const ok = run({ op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title: titledNote, notes: note, fields: {} } });
    if (!ok) return reply('I could not add the note. Please try again.');
    return reply(`${created ? 'I created the Notes section. ' : ''}Note added to “${displayTitle(section)}”.`, ops);
  }

  // 7) Aggiungi un elemento a una sezione: "Add <title> to the <name> section"
  const separators = [' to the section ', ' in the section ', ' to the ', ' in the ', ' to my ', ' in my ', ' to ', ' into ', ' under '];
  let bestIdx = -1;
  let bestSep = '';
  for (const sep of separators) {
    const idx = text.lastIndexOf(sep);
    if (idx > bestIdx || (idx === bestIdx && idx >= 0 && sep.length > bestSep.length)) {
      bestIdx = idx;
      bestSep = sep;
    }
  }
  if (/^(?:add|put|insert|save) /.test(text) && bestIdx > 0) {
    const rawTitle = clean.slice(0, bestIdx);
    const rawTarget = clean.slice(bestIdx + bestSep.length);
    const title = rawTitle.replace(/^(?:add|put|insert|save)\s+/i, '').trim();
    const cleanedTitle = cleanTitle(title, 'en');
    const targetName = rawTarget.replace(/\s+section$/i, '').replace(/^section\s+/i, '').trim();
    const foldedTarget = fold(targetName);
    if (!cleanedTitle || cleanedTitle.length > 120 || !targetName) return reply(HELP_TEXT_EN);

    let section = state.sections.find((s) => {
      const t = fold(displayTitle(s));
      return t === foldedTarget || foldedTarget.includes(t) || t.includes(foldedTarget);
    });
    let createdSection = false;
    if (!section) {
      const type = typeForAliasEn(targetName);
      if (type) {
        const ensured = ensureSection(type);
        section = ensured.section;
        createdSection = ensured.created;
      }
    }
    if (!section) {
      const available = state.sections.map((s) => `“${displayTitle(s)}”`).join(', ') || 'none';
      return reply(`I can't find a “${targetName}” section. Available sections: ${available}. You can create one with “Create a ${targetName} section”.`);
    }
    const inventoryTarget = section.type === 'inventory';
    const ok = run({ op: 'addItem', sectionId: section.id, item: { id: newId('itm'), title: cleanedTitle, fields: {} } });
    if (!ok) return reply('I could not add the item. Please try again.');
    const shown = displayTitle(section);
    return reply(
      `${createdSection ? `I created the “${shown}” section. ` : ''}Added “${cleanedTitle}” to ${inventoryTarget ? 'your packing list' : shown}.`,
      ops,
    );
  }

  // 6) Crea una sezione (dopo l'aggiunta di elementi: "Add a scarf to the gifts section" non è una creazione)
  if (/^(?:create|make|add|new) /.test(text) && (m = /^(?:create|make|add) (?:a )?(?:new )?section(?: (?:called|named|for|about))? (.+)$/.exec(text))) {
    const rawName = cleanTitle(grab(clean, m, 1), 'en');
    if (!rawName) return reply(HELP_TEXT_EN);
    const aliasType = typeForAliasEn(rawName);
    const existing = state.sections.find((s) => fold(displayTitle(s)) === fold(rawName) || (aliasType && s.type === aliasType));
    if (existing) {
      const shown = displayTitle(existing);
      return reply(`The “${shown}” section already exists. You can add items with “Add … to the ${shown.toLowerCase()} section”.`);
    }
    const type: SectionType = aliasType ?? 'custom';
    const template = SECTION_TEMPLATES[type];
    const title = type === 'custom' ? rawName.slice(0, 60) : template.title;
    const icon = type === 'custom' ? '📌' : template.icon;
    const ok = run({ op: 'addSection', section: { id: newId('sec'), type, title, icon } });
    if (!ok) return reply('I could not create the section. Please try again.');
    const shown = type === 'custom' ? title : getTemplate(type, 'en').title;
    return reply(`Section “${shown}” created. You can now add items with “Add … to the ${shown.toLowerCase()} section”.`, ops);
  }
  if (/^(?:create|make|add) /.test(text) && (m = /^(?:create|make|add) (?:a )?(?:new )?([a-z0-9 &'’-]+?) section$/.exec(text))) {
    const rawName = cleanTitle(grab(clean, m, 1), 'en');
    if (!rawName) return reply(HELP_TEXT_EN);
    const aliasType = typeForAliasEn(rawName);
    const existing = state.sections.find((s) => fold(displayTitle(s)) === fold(rawName) || (aliasType && s.type === aliasType));
    if (existing) {
      const shown = displayTitle(existing);
      return reply(`The “${shown}” section already exists. You can add items with “Add … to the ${shown.toLowerCase()} section”.`);
    }
    const type: SectionType = aliasType ?? 'custom';
    const template = SECTION_TEMPLATES[type];
    const title = type === 'custom' ? rawName.slice(0, 60) : template.title;
    const icon = type === 'custom' ? '📌' : template.icon;
    const ok = run({ op: 'addSection', section: { id: newId('sec'), type, title, icon } });
    if (!ok) return reply('I could not create the section. Please try again.');
    const shown = type === 'custom' ? title : getTemplate(type, 'en').title;
    return reply(`Section “${shown}” created. You can now add items with “Add … to the ${shown.toLowerCase()} section”.`, ops);
  }

  // 7) Domande generiche / fallback
  if (/\?$/.test(text) || /^(?:what|where|when|why|how|who|which|can|could|should|would|is|are|do|does|any|give|suggest|recommend|tell me)\b/.test(text)) {
    return reply(
      'In demo mode I do not have an AI model for tailored advice. I can still update your itinerary: try “Add adapter and sunglasses to my packing list”, “Add dinner at Da Mario to the food section”, “Create a gifts section” or “What’s missing?”. To get tailored advice, connect an AI model to the server (AI_API_KEY in the server .env file).',
    );
  }
  return reply(`I did not understand that command. ${HELP_TEXT_EN}`);
}
