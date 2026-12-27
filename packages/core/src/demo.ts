import { addDaysISO, todayISO } from './dates';
import type { Locale } from './locale';
import { createItem, createSection, createTrip, type CreateItemInput } from './trips';
import type { Attachment, Section, SectionType, Trip } from './types';

function linkAttachment(id: string, name: string, uri: string, createdAt: string): Attachment {
  return { id, name, mimeType: 'text/uri-list', size: 0, kind: 'link', uri, createdAt };
}

function demoSection(type: SectionType, items: CreateItemInput[], now: string): Section {
  const section = createSection(type, { now });
  section.items = items.map((item, index) => createItem({ ...item, id: item.id ?? `itm_demo_${type}_${index + 1}` }, now));
  return section;
}

/**
 * Viaggio di esempio "Parigi in 5 giorni" (o "Paris in 5 days" in inglese),
 * con date relative a oggi così da risultare sempre in programma.
 * Tutti i link sono finti (example.com).
 */
export function buildDemoTrip(nowDate: Date = new Date(), locale: Locale = 'it'): Trip {
  const en = locale === 'en';
  const now = nowDate.toISOString();
  const today = todayISO(nowDate);
  const start = addDaysISO(today, 21);
  const end = addDaysISO(start, 4);
  const day = (offset: number) => addDaysISO(start, offset);

  const trip = createTrip(
    {
      name: en ? 'Paris in 5 days' : 'Parigi in 5 giorni',
      destination: en ? 'Paris, France' : 'Parigi, Francia',
      emoji: '🗼',
      color: 'indigo',
      startDate: start,
      endDate: end,
      notes: en
        ? 'Sample trip preloaded: edit or delete it whenever you like. Tickets and bookings are fake and only show how the app works.'
        : 'Viaggio di esempio precaricato: modificalo o cancellalo quando vuoi. Biglietti e prenotazioni sono finti e servono solo a mostrare come funziona l’app.',
      sectionTypes: [],
    },
    { id: 'trip_demo_parigi', now },
  );

  trip.sections = [
    demoSection(
      'flights',
      [
        {
          title: en ? 'Outbound flight Rome → Paris' : 'Volo andata Roma → Parigi',
          fields: {
            airline: 'ITA Airways',
            flightNumber: 'AZ 318',
            from: en ? 'Rome Fiumicino (FCO)' : 'Roma Fiumicino (FCO)',
            to: en ? 'Paris Charles de Gaulle (CDG)' : 'Parigi Charles de Gaulle (CDG)',
            date: start,
            departureTime: '08:15',
            arrivalTime: '10:25',
            confirmation: 'DEMO-PAR-01',
            price: en ? '€148' : '148 €',
            seat: '14A',
          },
          notes: en
            ? 'Carry-on included. Check in online 24 hours before departure.'
            : 'Bagaglio a mano incluso. Fare il check-in online 24 ore prima.',
          attachments: [
            linkAttachment(
              'att_demo_volo',
              en ? 'Boarding pass (sample)' : 'Carta d’imbarco (esempio)',
              'https://example.com/demo/carta-imbarco',
              now,
            ),
          ],
        },
        {
          title: en ? 'Return flight Paris → Rome' : 'Volo ritorno Parigi → Roma',
          fields: {
            airline: 'ITA Airways',
            flightNumber: 'AZ 319',
            from: en ? 'Paris Charles de Gaulle (CDG)' : 'Parigi Charles de Gaulle (CDG)',
            to: en ? 'Rome Fiumicino (FCO)' : 'Roma Fiumicino (FCO)',
            date: end,
            departureTime: '19:40',
            arrivalTime: '21:55',
            confirmation: 'DEMO-PAR-02',
            price: en ? '€162' : '162 €',
            seat: '16F',
          },
        },
      ],
      now,
    ),
    demoSection(
      'lodging',
      [
        {
          title: 'Hôtel des Abbesses',
          geo: { lat: 48.8847, lng: 2.3389, label: '18 rue des Abbesses, Montmartre, Parigi', source: 'demo' },
          fields: {
            address: en ? '18 rue des Abbesses, 75018 Paris' : '18 rue des Abbesses, 75018 Parigi',
            checkIn: start,
            checkOut: end,
            confirmation: 'DEMO-HOTEL-77',
            price: en ? '€640' : '640 €',
            phone: '+33 1 00 00 00 00',
            link: 'https://example.com/demo/hotel',
          },
          notes: en
            ? 'Breakfast included. 24-hour reception. Free luggage storage.'
            : 'Colazione inclusa. Reception aperta 24 ore. Deposito bagagli gratuito.',
          attachments: [
            linkAttachment(
              'att_demo_hotel',
              en ? 'Hotel booking (sample)' : 'Prenotazione hotel (esempio)',
              'https://example.com/demo/prenotazione-hotel',
              now,
            ),
          ],
        },
      ],
      now,
    ),
    demoSection(
      'transport',
      [
        {
          title: 'RER B: CDG → Gare du Nord',
          fields: {
            mode: en ? 'Train (RER B)' : 'Treno (RER B)',
            operator: 'RATP',
            from: 'Aéroport Charles de Gaulle',
            to: 'Gare du Nord',
            date: start,
            time: '11:10',
            price: en ? '€11.80' : '11,80 €',
          },
          notes: en
            ? 'Tickets can be bought at the machines or in the Paris transport app.'
            : 'Biglietto acquistabile alle macchinette o dall’app dei trasporti parigini.',
        },
        {
          title: 'Metro 2: Gare du Nord → Abbesses',
          fields: {
            mode: 'Metro',
            operator: 'RATP',
            from: 'Gare du Nord',
            to: 'Abbesses',
            date: start,
            time: '11:55',
            price: en ? '€2.50' : '2,50 €',
          },
          notes: en
            ? 'Get off in rue des Abbesses: the hotel is a two-minute walk away.'
            : 'Uscita in rue des Abbesses: l’hotel è a due minuti a piedi.',
        },
      ],
      now,
    ),
    demoSection(
      'food',
      [
        {
          title: en ? 'Croissant and pain au chocolat' : 'Croissant e pain au chocolat',
          geo: { lat: 48.8867, lng: 2.3431, label: 'Montmartre, Parigi', source: 'demo' },
          fields: {
            kind: en ? 'Breakfast' : 'Colazione',
            place: en ? 'Neighbourhood bakery' : 'Boulangerie di quartiere',
            area: 'Montmartre',
            price: en ? '€4–7' : '4–7 €',
            tip: en
              ? 'Go early: croissants come out warm all morning.'
              : 'Andare presto la mattina: i cornetti escono caldi per tutta la mattina.',
          },
        },
        {
          title: 'Steak frites',
          geo: { lat: 48.859, lng: 2.362, label: 'Le Marais, Parigi', source: 'demo' },
          fields: {
            kind: en ? 'Local dish' : 'Piatto tipico',
            place: en ? 'Neighbourhood bistro' : 'Bistrot di zona',
            area: 'Le Marais',
            price: en ? '€22–28' : '22–28 €',
            tip: en
              ? 'Ask for the cooking level: “à point” is pink in the middle. Bread is almost always included.'
              : 'Chiedere la cottura: “à point” è rosata al centro. Il pane in tavola è quasi sempre incluso.',
          },
        },
        {
          title: en ? 'Butter and sugar crêpe' : 'Crêpe burro e zucchero',
          geo: { lat: 48.8425, lng: 2.35, label: 'Rue Mouffetard, Parigi', source: 'demo' },
          fields: {
            kind: 'Street food',
            place: en ? 'Stall in Rue Mouffetard' : 'Bancarella in Rue Mouffetard',
            area: en ? 'Latin Quarter' : 'Quartiere Latino',
            price: en ? '€5–7' : '5–7 €',
            tip: en
              ? 'Also try it with raspberry jam or dark chocolate.'
              : 'Provare anche la versione con marmellata di lamponi o con il cioccolato fondente.',
          },
        },
      ],
      now,
    ),
    demoSection(
      'tickets',
      [
        {
          title: en ? 'The Louvre' : 'Museo del Louvre',
          geo: { lat: 48.8606, lng: 2.3376, label: en ? 'The Louvre, Paris' : 'Museo del Louvre, Parigi', source: 'demo' },
          reminder: { minutesBefore: 1440 },
          fields: {
            place: en ? 'The Louvre' : 'Museo del Louvre',
            type: en ? 'Skip-the-line ticket' : 'Biglietto salta-fila',
            address: en ? 'Rue de Rivoli, 75001 Paris' : 'Rue de Rivoli, 75001 Parigi',
            date: day(1),
            time: '09:30',
            price: en ? '€22' : '22 €',
            confirmation: 'DEMO-LOUVRE',
            link: 'https://example.com/demo/louvre',
          },
          notes: en
            ? 'Entry booked for the Sully wing. You can exit through the pyramid.'
            : 'Ingresso prenotato per l’ala Sully. Uscita possibile dalla piramide.',
          attachments: [
            linkAttachment(
              'att_demo_louvre',
              en ? 'Louvre ticket (sample)' : 'Biglietto Louvre (esempio)',
              'https://example.com/demo/biglietto-louvre',
              now,
            ),
          ],
        },
        {
          title: en ? 'Eiffel Tower — summit access' : 'Torre Eiffel — accesso alla cima',
          geo: { lat: 48.8584, lng: 2.2945, label: en ? 'Eiffel Tower, Paris' : 'Torre Eiffel, Parigi', source: 'demo' },
          reminder: { minutesBefore: 180 },
          fields: {
            place: en ? 'Eiffel Tower' : 'Torre Eiffel',
            type: en ? 'Summit access by lift' : 'Accesso cima con ascensore',
            address: en ? 'Champ de Mars, 75007 Paris' : 'Champ de Mars, 75007 Parigi',
            date: day(2),
            time: '17:30',
            price: en ? '€29.50' : '29,50 €',
            confirmation: 'DEMO-TOUR-EIFFEL',
          },
          notes: en
            ? 'Arrive 20 minutes early for the security check.'
            : 'Arrivare 20 minuti prima per il controllo di sicurezza.',
        },
        {
          title: en ? 'Seine sunset cruise' : 'Crociera sulla Senna al tramonto',
          geo: { lat: 48.8638, lng: 2.3017, label: en ? 'Pont de l’Alma, Paris' : 'Pont de l’Alma, Parigi', source: 'demo' },
          reminder: { minutesBefore: 1440 },
          fields: {
            place: en ? 'Pont de l’Alma' : 'Pont de l’Alma',
            type: en ? '1-hour cruise' : 'Crociera di 1 ora',
            address: en ? 'Port de la Conference, 75008 Paris' : 'Port de la Conférence, 75008 Parigi',
            date: day(3),
            time: '19:00',
            price: en ? '€18' : '18 €',
            confirmation: 'DEMO-SEINE',
          },
          notes: en
            ? 'Board 15 minutes before departure; bring a light jacket for the evening.'
            : 'Imbarco 15 minuti prima; portare una giacca leggera per la sera.',
        },
      ],
      now,
    ),
    demoSection(
      'inventory',
      [
        {
          title: en ? 'Passport' : 'Passaporto',
          fields: { category: en ? 'Documents' : 'Documenti', qty: '1' },
          notes: en ? 'Check expiry: at least 6 months of validity.' : 'Controllare la scadenza: almeno 6 mesi di validità.',
          done: true,
        },
        { title: en ? 'Offline boarding pass' : 'Carta d’imbarco offline', fields: { category: en ? 'Documents' : 'Documenti', qty: '1' }, done: true },
        { title: en ? 'Charger and cable' : 'Caricabatterie e cavo', fields: { category: en ? 'Electronics' : 'Elettronica', qty: '1' } },
        { title: en ? 'Plug adapter (type C/E)' : 'Adattatore presa (tipo C/E)', fields: { category: en ? 'Electronics' : 'Elettronica', qty: '1' } },
        { title: en ? 'Power bank' : 'Power bank', fields: { category: en ? 'Electronics' : 'Elettronica', qty: '1' }, notes: en ? 'Cabin baggage only.' : 'Solo nel bagaglio a mano.' },
        { title: en ? 'Comfortable shoes' : 'Scarpe comode', fields: { category: en ? 'Clothing' : 'Abbigliamento', qty: '1' } },
        { title: en ? 'Light rain jacket' : 'Giacca leggera da pioggia', fields: { category: en ? 'Clothing' : 'Abbigliamento', qty: '1' } },
        { title: en ? 'Foldable umbrella' : 'Ombrello pieghevole', fields: { category: en ? 'Clothing' : 'Abbigliamento', qty: '1' } },
        { title: en ? 'Travel toothbrush and toothpaste' : 'Spazzolino e dentifricio da viaggio', fields: { category: en ? 'Toiletries' : 'Igiene', qty: '1' } },
        {
          title: en ? 'Personal medication' : 'Medicine personali',
          fields: { category: en ? 'Health' : 'Salute', qty: '1' },
          notes: en ? 'Include your regular medicines and a small travel kit.' : 'Includere i farmaci abituali e una piccola farmacia da viaggio.',
        },
      ],
      now,
    ),
    demoSection(
      'notes',
      [
        {
          title: en ? 'Useful phrases in French' : 'Frasi utili in francese',
          notes: en
            ? 'Bonjour = hello\nMerci = thank you\nS’il vous plaît = please\nUne table pour deux, s’il vous plaît = a table for two, please\nCombien ça coûte ? = how much is it?'
            : 'Bonjour = buongiorno\nMerci = grazie\nS’il vous plaît = per favore\nUne table pour deux, s’il vous plaît = un tavolo per due\nCombien ça coûte ? = quanto costa?',
        },
        {
          title: en ? 'Useful numbers' : 'Numeri utili',
          notes: en
            ? 'Emergencies (EU): 112\nPolice: 17\nAmbulance: 15\nKeep the hotel reception number handy.'
            : 'Emergenze (UE): 112\nPolizia: 17\nAmbulanza: 15\nTenere a portata di mano il numero della reception dell’hotel.',
        },
        {
          title: en ? 'Souvenirs to bring home' : 'Souvenir da riportare',
          notes: en
            ? 'Macarons, postcards from the Louvre, a box of French tea for those staying at home.'
            : 'Macaron, cartoline dal Louvre, una bustina di tè francese per chi resta a casa.',
        },
      ],
      now,
    ),
  ];

  return trip;
}
