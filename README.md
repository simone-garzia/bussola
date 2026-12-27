# 🧭 Bussola

**Organizzatore di viaggi local-first per iOS, Android e web**, con sezioni personalizzabili, allegati (PDF, foto, link), **luoghi su mappa con distanze e indicazioni Google Maps**, **prenotazioni con import biglietti e promemoria**, **suggerimenti automatici con filtri** (cibo tipico, dove dormire), **lista valigia predefinita** e un assistente AI che aggiorna l'itinerario e spunta la valigia. **Interfaccia e assistente in italiano e inglese.**

> Un progetto per ogni viaggio. Dentro, le schede che ti servono: voli, pernottamenti, spostamenti, cibo tipico, biglietti, inventario, note… e tutto ciò che aggiungi tu.

> **Percorso attuale del progetto:** `D:\bussola`
> **Documenti per chi sviluppa:** `AGENTS.md` (regole operative per ogni sessione), `docs/PROJECT_STATE.md` (stato attuale, decisioni, log delle sessioni, roadmap), `docs/I18N.md` (come funziona e come si estende la UI bilingue).

| Home | Dettaglio viaggio | Inventario |
| --- | --- | --- |
| ![Home con un viaggio](docs/screenshots/home-viaggi.jpg) | ![Dettaglio voli](docs/screenshots/dettaglio-voli.jpg) | ![Inventario con checklist](docs/screenshots/inventario.jpg) |
| **Assistente AI** | **Nuovo viaggio** | **Impostazioni** |
| ![Assistente AI al lavoro](docs/screenshots/assistente-ai.jpg) | ![Calendario nel form viaggio](docs/screenshots/calendario.jpg) | ![Impostazioni, backup e server AI](docs/screenshots/impostazioni.jpg) |
| **English — viaggio** | **English — assistente demo** | **English — impostazioni** |
| ![Dettaglio viaggio in inglese](docs/screenshots/dettaglio-voli-en.jpg) | ![Assistente demo in inglese](docs/screenshots/assistente-demo-en.jpg) | ![Impostazioni in inglese con selettore lingua](docs/screenshots/impostazioni-en.jpg) |
| **Prenotazioni e visite** | **Suggerimenti Cibo con filtri** | **Lista valigia predefinita** |
| ![Prenotazioni e visite con distanze e promemoria](docs/screenshots/prenotazioni-visite.jpg) | ![Suggerimenti cibo con filtri](docs/screenshots/suggerimenti-cibo.jpg) | ![Lista valigia predefinita](docs/screenshots/inventario-lista-predefinita.jpg) |
| **Mappa del viaggio** | **Luogo e mappa nella prenotazione** | **Import biglietto** |
| ![Mappa del viaggio](docs/screenshots/mappa-viaggio.jpg) | ![Dettaglio luogo e mappa](docs/screenshots/dettaglio-luogo-mappa.jpg) | ![Import biglietto](docs/screenshots/import-biglietto.jpg) |

*(Screenshot della versione web, 1000 px di larghezza. Su telefono l'interfaccia è la stessa, adattata alla larghezza dello schermo. La lingua si cambia al volo da Impostazioni.)*

---

## Indice

1. [L'idea in breve](#1-lidea-in-breve)
2. [Cosa sa fare oggi](#2-cosa-sa-fare-oggi)
3. [Architettura e decisioni di progetto](#3-architettura-e-decisioni-di-progetto)
4. [Struttura del repository](#4-struttura-del-repository)
5. [Avvio rapido](#5-avvio-rapido)
6. [Configurare l'assistente AI](#6-configurare-lassistente-ai)
7. [Dati, allegati, backup e privacy](#7-dati-allegati-backup-e-privacy)
8. [Test e verifiche](#8-test-e-verifiche)
9. [Build e pubblicazione](#9-build-e-pubblicazione)
10. [Limiti attuali e roadmap](#10-limiti-attuali-e-roadmap)

---

## 1. L'idea in breve

Organizzare un viaggio significa tenere insieme cose diverse: un volo con il suo codice di prenotazione, un hotel con check-in e indirizzo, i biglietti dei musei, i piatti da provare, i treni, la lista di cosa mettere in valigia. Le app generaliste (note, fogli di calcolo, cartelle di file) costringono a inventarsi una struttura ogni volta.

**Bussola** ribalta il problema:

- **Un progetto per ogni viaggio** (nome, destinazione, date, copertina, note).
- **Sezioni componibili**: ogni viaggio parte con le schede che scegli e puoi aggiungerne, rinominarle, riordinarle o eliminarle in qualsiasi momento.
- **Campi giusti per ogni scheda**: un volo ha compagnia, numero, orari, codice; un ristorante ha piatto, zona, prezzo, consiglio. Niente moduli vuoti e identici per tutto.
- **Risorse accanto agli elementi**: biglietti PDF, foto delle prenotazioni, link utili, salvati direttamente sull'elemento a cui servono.
- **Un assistente AI** che capisce il linguaggio naturale e lavora sull'itinerario: «aggiungi in valigia adattatore e occhiali da sole», «sposta il volo di ritorno», «crea una sezione regali», «cosa mi manca?». Le modifiche compaiono subito nel viaggio.
- **Local-first**: nessun account, nessun server dati. I viaggi e i file stanno sul dispositivo; un backup JSON (con allegati inclusi) permette di non perderli o spostarli su un altro telefono.

---

## 2. Cosa sa fare oggi

### Novità Sessione 10 — funzionalità (F1–F13)

- **F1 · Vista «Oggi» / modalità in viaggio** (`trip/[id]/today`): durante il viaggio mostra gli impegni di oggi in ordine, il **prossimo evidenziato** con conto alla rovescia («tra 2 h 15 min»), codice prenotazione e indicazioni a un tocco; per i viaggi futuri **countdown** e la checklist **«Cosa manca»** (voli/spostamenti, alloggio, date, codici di conferma, valigia); card **«In corso»** in home con prossimo impegno e accesso rapido a Oggi.
- **F2 · Piano del viaggio giorno per giorno** (`trip/[id]/plan`): selettore giorni con puntino sugli impegni, eventi ordinati per orario, **tempi di percorrenza a piedi** tra tappe geolocalizzate, blocco **flessibili** (mattina/pomeriggio/sera), avviso **«Giornata intensa»** quando le tappe sono lontane. Cibo e sezioni personalizzate hanno ora **Data/Ora facoltative**.
- **F3 · Mappa del giorno con percorso reale** (`trip/[id]/map`): filtro Giorno / Tutto il viaggio, pin **numerati in ordine di tappa**, **polilinea del percorso** (geometria OSRM dal server, tratteggiata se stima), distanza/tempo totali e pulsante **«Apri il percorso in Google Maps»** multi-tappa.
- **F4 · Budget e spese** (`trip/[id]/budget`): preventivato (dai campi costo) vs speso, disponibile o superamento, **per persona**, barre per categoria, **spese per giorno**, elenco spese con aggiunta/modifica/eliminazione da **bottom sheet**; numero viaggiatori regolabile.
- **F5 · Documenti del viaggio** (`trip/[id]/documents`): tutti i file/PDF/foto/link e i codici di prenotazione a portata di mano, **ricerca**, filtri, apertura file/link e **QR code ingrandito** (generato offline dal codice o dal link) da mostrare al banco.
- **F6 · Promemoria estesi automatici**: oltre ai promemoria manuali, notifiche locali per **check-in 24 h prima**, **partenza volo 3 h prima**, **check-out alle 08:00** e **«Prepara la valigia» il giorno prima alle 18:00**.
- **F7 · Ricerca, filtri e riordino nelle sezioni**: campo di ricerca nella sezione, filtro **«Da preparare»** in inventario, ordinamento **A–Z / Per data** e **riordino manuale** con frecce.
- **F8 · Export calendario `.ics`**: voli, arrivi, check-in/out, spostamenti e prenotazioni esportabili come file calendario condivisibile (riquadro «Azioni» del viaggio e fondo del Piano).
- **F9 · Meteo**: previsioni Open-Meteo (gratuite, senza chiave) tramite il server in Oggi, Piano e valigia; nella valigia propone voci extra in base al meteo (ombrello/impermeabile, cappotto/sciarpa, crema solare).
- **F10 · Assistente AI**: **Annulla** le ultime modifiche applicate dall'AI (barra nella scheda viaggio e in chat), badge **«✨ AI»** sugli elementi toccati dall'AI, **preferenze suggerimenti** in Impostazioni (stile di cucina, budget) inviate al server per filtrare Cibo e locali.
- **F11 · Import da foto/screenshot (OCR)**: nel form di import prenotazione un pulsante sceglie una foto e il server ne legge il testo con **tesseract.js** (italiano/inglese) e compila i campi con le stesse euristiche/AI del PDF.
- **F12 · Condivisione viaggio**: condivisione del riepilogo del viaggio tramite il pannello di sistema (testo leggibile con date, destinazione, sezioni ed elementi). La sincronizzazione multi-dispositivo in tempo reale resta un'estensione futura (serve un backend con account).
- **F13 · Compagni di viaggio**: numero viaggiatori nel form viaggio e nel budget; moltiplica le quantità della valigia e calcola le quote a persona.

### Novità Sessione 10 — interfaccia (U1–U9)

- **U1 · Tema scuro dedicato** con scelta **Sistema / Chiaro / Scuro** in Impostazioni → Aspetto, palette scura separata (non invertita) e contrasto dei testi ricalibrato.
- **U2 · Home riorganizzata**: ricerca e filtri fissi in alto, card «In corso» con prossimo impegno, card viaggio con prossimo evento/countdown e «da sistemare».
- **U3 · Skeleton loader e transizioni brevi** (150–300 ms): scheletri in home e nei suggerimenti, barra di avanzamento animata, `LayoutAnimation` su spunte, riordino ed elenchi.
- **U4 · Haptics e micro-interazioni** (`expo-haptics`): vibrazione leggera su salvataggi, eliminazioni, spunte, chip e bottoni.
- **U5 · Accessibilità**: target tattili ≥ 44 pt, etichette per screen reader su nuovi controlli, stati non affidati al solo colore.
- **U6 · Bottom sheet**: pannelli dal basso per nuova spesa, QR documenti e azioni del viaggio.
- **U7 · Layout responsive**: griglia a 2 colonne in home e contenuti più larghi su tablet/web.
- **U8 · Introduzione al primo avvio**: 3 schermate con «Crea il primo viaggio» / «Prova l'esempio» / «Salta», rivedibile dalle Impostazioni.
- **U9 · Restyling**: card con ombre più morbide e bordi attenuati, icon bubbles coerenti, stati vuoti illustrati.

### Web app / PWA sul telefono (gratis, senza Apple ID)

- **Online su https://bussola-web.onrender.com** (Render Static Site gratuito, servizio `bussola-web`, deploy `dep-dcoou4ec6qcc738ts0i0`): è l'app completa anche su iPhone/iPad/Android/PC, con il **server online già preimpostato** (`EXPO_PUBLIC_AI_SERVER_URL` al build).
- **Installazione su iPhone (gratis, nessun account Apple)**: apri il link in **Safari** → **Condividi** → **Aggiungi alla schermata Home** → «Aggiungi». Compare l'icona Bussola; si apre a schermo intero come un'app, senza PC acceso.
- **Funziona anche offline** per l'app shell: un service worker precachea tutti i file (manifest + icone + bundle); i dati restano sul telefono in `localStorage`/`IndexedDB`. Le chiamate al server (meteo, suggerimenti, OCR, mappe) richiedono rete, come nell'APK.
- **Differenze rispetto all'app nativa**: niente notifiche locali (i promemoria restano salvati ma senza avvisi), niente vibrazione (haptics), condivisione file tramite download/Web Share del browser, allegati in IndexedDB (limite 20 MB per file). Tutto il resto (Oggi, Piano, Mappa del giorno, Budget, Documenti/QR, tema scuro, onboarding, valigia) c'è.
- **Pubblicazione**: `npm run build:web` ora copia icone PWA (`app/public/`), genera `manifest.json` e `sw.js` (precache versionata) e `404.html`; su Render ci sono la rewrite `/* → /index.html` (deep link) e il build automatico da `main`.

### Viaggi

- Creazione, modifica ed eliminazione di un viaggio con **emoji**, **colore di copertina** (8 palette), destinazione, date di partenza/ritorno e note.
- **Stato automatico** calcolato rispetto a oggi: *Date da definire*, *Tra N giorni*, *Domani si parte*, *Si parte oggi*, *In corso · giorno X di Y*, *Concluso*.
- Home con **ricerca** (in nome, destinazione, sezioni, titoli, campi e note), **filtri** (Tutti, In programma, In corso, Bozze, Conclusi), ordinamento intelligente (in corso → in programma → bozze → conclusi) e conto alla rovescia.
- Calendario mensile integrato per scegliere le date (identico su iOS, Android e web, nessuna dipendenza nativa).

### Sezioni ed elementi

- 7 **sezioni standard** + **sezione personalizzata** (lista libera con titolo ed emoji a scelta).
- Aggiunta, rinomina (titolo + emoji), riordino con frecce ed eliminazione con conferma.
- Fino a 20 sezioni per viaggio; le sezioni standard sono uniche, le personalizzate sono illimitate.
- **Inventario** con checklist, barra di avanzamento, percentuale, categorie e quantità: si spunta direttamente dalla lista.
- Ogni elemento ha: titolo, campi specifici della sezione, note, allegati e (solo per l'inventario) stato "pronto".
- Form "Nuovo elemento" con **Campi dinamici** in due colonne, pulsante **Salva e aggiungi un altro** per l'inventario (mantiene la categoria) e possibilità di modificare anche eventuali campi extra aggiunti dall'AI.

| Sezione | A cosa serve | Campi principali |
| --- | --- | --- |
| ✈️ **Voli** | Tratte e prenotazioni | Compagnia, numero volo, partenza, arrivo, data, ora partenza/arrivo, codice prenotazione, costo, posto |
| 🏨 **Pernottamenti** | Hotel, B&B, appartamenti | Indirizzo, check-in, check-out, codice, costo, telefono, link prenotazione |
| 🚆 **Spostamenti** | Treni, bus, metro, transfer | Tipo, operatore, da, a, data, ora, biglietto/conferma, costo, link |
| 🍝 **Cibo** | Cosa mangiare di tipico e dove | Tipo (piatto tipico, locale, street food…), dove, zona, prezzo indicativo, data e ora facoltative, consiglio |
| 🎟️ **Prenotazioni e visite** | Visite guidate, musei, eventi e prenotazioni | Luogo/attrazione, tipo, indirizzo, data, ora, costo, codice, link + **promemoria** e **mappa** |
| 🎒 **Inventario** | La valigia | Categoria, quantità + checklist con avanzamento + **lista predefinita** |
| 📝 **Note** | Appunti e promemoria | Titolo + testo libero |
| 📌 **Personalizzata** | Qualsiasi altra esigenza | Titolo, data e ora facoltative, testo, allegati, emoji a scelta |

> La vecchia sezione «Biglietti» è diventata **«Prenotazioni e visite»** (in inglese «Bookings & visits»): i dati esistenti vengono migrati automaticamente, le rinomine personalizzate restano.

### Luoghi, mappe e distanze

- Ogni elemento (tranne inventario e note) può avere un **luogo geolocalizzato**: si cerca l'indirizzo o il nome (OpenStreetMap/Nominatim) e l'app salva coordinate e etichetta.
- **Distanza subito visibile**: sulle card compare «~ 1,8 km · 22 min a piedi» dalla base del viaggio (il primo alloggio geolocalizzato, altrimenti il primo elemento con luogo) e un promemoria per le prenotazioni.
- Nella scheda elemento: **anteprima mappa** (Leaflet + OpenStreetMap), distanza dalla base e pulsanti **Indicazioni** verso Google Maps (a piedi / in auto / mezzi pubblici) più «Apri in Google Maps».
- **Mappa del viaggio** (icona mappa nell'header): tutti i luoghi del viaggio su una mappa interattiva, con elenco, distanze dalla base e indicazioni. Con il filtro per giorno: tappe numerate in ordine, **percorso reale** (polilinea OSRM), totali e percorso multi-tappa in Google Maps.
- I link a Google Maps e Apple Maps sono URL universali gratuiti: nessuna API key, nessun billing.

### Prenotazioni e visite: import biglietti e promemoria

- **Importa biglietto** (dalla tab Prenotazioni e visite): da **PDF**, **link** pubblico o **testo** incollato. Il server estrae il testo (pdfjs-dist), l'AI (se configurata) compila i campi, altrimenti lo fa un parser deterministico (date, orari, codici, link, indirizzo). L'utente controlla e salva; il PDF resta allegato in locale.
- **Promemoria locali** (expo-notifications, nessun server): default *1 giorno prima*, con preset (1 settimana, 2 giorni, 1 giorno, 3 ore, 1 ora) o intervallo **personalizzato** (minuti/ore/giorni). Le notifiche vengono riprogrammate a ogni modifica; su web il promemoria resta salvato ma non invia avvisi. In più, promemoria automatici: check-in volo 24 h prima, partenza volo 3 h prima, check-out alle 08:00, «Prepara la valigia» il giorno prima alle 18:00.
- **Import da foto/screenshot (OCR)**: il pulsante «Scegli foto o screenshot» invia l'immagine al server (`/api/import/booking` con `imageBase64`), che ne estrae il testo con tesseract.js (italiano/inglese) e compila i campi come per i PDF. I PDF scansionati (solo immagini) non hanno ancora OCR lato PDF.

### Suggerimenti automatici con filtri (Cibo e Pernottamenti)

- Nelle tab **Cibo** e **Pernottamenti** c'è una scheda «Cosa mangiare» / «Dove dormire» con una **preselezione di proposte** da aggiungere con un tocco (oppure ignorare e aggiungere elementi personalizzati con il pulsante in basso).
- **Cibo**: piatti tipici (AI se configurata, altrimenti Wikivoyage) + locali reali da OpenStreetMap (Overpass) attorno all'hotel o al centro, con tipo, cucina, indirizzo, fascia di prezzo stimata, distanza dal centro e dall'hotel, link a Google Maps e alle recensioni.
- **Pernottamenti**: zone consigliate (AI o Wikivoyage) + strutture reali da OpenStreetMap (hotel, B&B, ostelli, appartamenti…) con stelle OSM quando presenti, fascia di prezzo stimata e distanze.
- **Filtri** in entrambe le schede: **costo** (€ / €€ / €€€), **distanza dal centro**, **distanza dall'hotel**, **con valutazioni**; contatore dei risultati e «Azzera filtri».
- **Aggiornamento**: ogni risposta ha data e fonte; cache server (7 giorni per i testi, 24 ore per i POI) e cache locale nell'app (funziona anche offline con l'ultimo dato). Il pulsante **Aggiorna** forza dati freschi.
- **Se il server non è raggiungibile**: la scheda verifica prima `/api/health` (timeout 6 s) e mostra un errore chiaro con il pulsante **Riprova** e **Impostazioni**, senza riprovare all'infinito; se c'è un risultato in cache locale, viene mostrato quello. Su un telefono fisico «server non raggiungibile» di solito significa che in Impostazioni c'è ancora `10.0.2.2`/`localhost` (indirizzi validi solo su emulatore/PC) invece dell'IP del computer nella stessa Wi-Fi — vedi §9 «Server sul telefono».
- Onestà dei dati: prezzi e valutazioni sono **stime** o dati della fonte (stelle OSM); le recensioni complete si aprono su Google Maps. Nessuna API a pagamento.

### Lista valigia predefinita

- Nella tab **Inventario**: «Lista predefinita» con **209 voci** localizzate IT/EN in **10 sezioni**: Documenti, Soldi e carte, Elettronica, **Vestiario**, **Letto e riposo** (pigiama leggero/pesante, cuffia per dormire, tappi per le orecchie, ciabatte, plaid…), **Trekking e sport** (tuta, scarpe e calze sportive, scarpe/scarponi da trekking, calzettoni, bastoncini, zaino, torcia frontale, mappa e bussola…), **Bagno e igiene** (spazzolino, dentifricio, sapone, bagnoschiuma, shampoo, balsamo, rasoio, trucchi, lenti a contatto…), Salute, Bagaglio, Varie.
- Voci filtrate per **categoria** e suggerite in base a **durata del viaggio, stagione e destinazione** (mare, montagna/sci, trekking, cammini…); le voci «sempre utili» (es. spazzolino, dentifricio, sapone, pigiama leggero, cuffia, tappi, tuta, scarpe sportive) compaiono in ogni viaggio, quelle stagionali solo quando servono. Riferimenti incrociati con checklist di OutdoorGearLab, SmarterTravel, Eagle Creek, REI, MonkeyTravel e CleverHiker.
- Aggiunta con un tocco o «Aggiungi tutti»: le voci già presenti non vengono riproposte; quantità suggerita per mutande/calze/magliette (giorni di viaggio, max 7). Gli elementi personalizzati restano sempre possibili.

### Allegati

- **File** scelti dal dispositivo (PDF, immagini, biglietti, documenti fino a **20 MB** ciascuno).
- **Link** con etichetta e URL (http/https, mailto, tel), normalizzati automaticamente.
- Apertura con il visualizzatore/condivisione di sistema su iOS/Android, nuova scheda sul web.
- Su iOS/Android i file sono copiati nella cartella documenti dell'app; sul web sono salvati come Blob in **IndexedDB**. Il backup li include in base64.

### Assistente AI

- Chat per ogni viaggio, con cronologia salvata e cancellabile, suggerimenti rapidi e indicazione della modalità attiva (**AI connessa · modello** oppure **Modalità demo**).
- **Modalità AI**: qualunque provider compatibile OpenAI con *function calling* (OpenAI, OpenRouter, Groq, Ollama, ecc.). Il modello vede lo stato del viaggio e può creare sezioni, aggiungere/modificare/eliminare elementi, spuntare la valigia, aggiornare i dati del viaggio.
- **Modalità demo** (nessuna chiave richiesta): un parser locale gestisce i comandi più comuni in italiano e in inglese — vedi [Comandi della modalità demo](#comandi-della-modalità-demo).
- **Lingua**: l'app invia la lingua dell'interfaccia (`it` o `en`) insieme alla richiesta; il prompt di sistema, le risposte, gli errori del provider e i testi dell'assistente demo seguono quella lingua.
- Le modifiche chieste all'AI vengono restituite all'app come **operazioni validate** e applicate allo stato locale: l'interfaccia si aggiorna subito, senza ricaricare nulla.

### Lingua dell'interfaccia (Italiano / English)

- Selettore in **Impostazioni → Lingua dell'interfaccia**: il cambio è immediato in tutta l'app e resta salvato sul dispositivo.
- Vengono tradotte tutte le stringhe dell'app, i titoli/descrizioni/campi delle sezioni standard, i nomi dei colori, le date e gli stati del viaggio.
- Le sezioni standard non rinominate seguono la lingua (**Voli → Flights, Pernottamenti → Stays, Spostamenti → Transport, Cibo → Food, Prenotazioni e visite → Bookings & visits, Inventario → Packing list, Note → Notes, Sezione personalizzata → Custom section**); le sezioni rinominate, quelle personalizzate e i contenuti scritti dall'utente restano come sono.
- L'assistente (demo e AI) risponde nella lingua dell'interfaccia; la modalità demo capisce anche i comandi inglesi (“Add adapter and sunglasses to my packing list”, “Mark the power bank as packed”, “What's missing?”, “Create a gifts section”).
- Il viaggio di esempio viene creato nella lingua attiva al momento del caricamento (“Parigi in 5 giorni” / “Paris in 5 days”).
- Dettagli tecnici ed estensione ad altre lingue: `docs/I18N.md`.

### Dati e backup

- Salvataggio automatico a ogni modifica; ricaricamento completo alla riapertura.
- **Backup completo** in un file JSON: viaggi, sezioni, elementi, link e file allegati in base64. Export con download (web) o menu di condivisione (telefono), import con conferma e sostituzione dei dati attuali.
- **Viaggio di esempio** "Parigi in 5 giorni" precaricabile con un tocco (voli, hotel, spostamenti, cibo, prenotazioni geolocalizzate con promemoria, valigia da 10 elementi, note e allegati di esempio).
- **Cancellazione totale** dei dati locali con conferma.

### Impostazioni

- Indirizzo del server AI configurabile e persistente, con **verifica di connessione** e pulsante "Predefinito".
- **Aspetto**: tema Sistema / Chiaro / Scuro (palette dedicata, persistente).
- **Preferenze suggerimenti**: stile di cucina (tutti, locale, vegetariano, vegano, street food, ristoranti) e budget (qualsiasi, economico, medio, alto): filtrano Cibo e locali sul server.
- **Introduzione**: rivedi le schermate di benvenuto.
- Statistiche dei dati locali, export/import backup, caricamento esempio, reset.

---

## 3. Architettura e decisioni di progetto

```mermaid
flowchart LR
  subgraph D["📱 Dispositivo — iOS / Android / Web"]
    UI["App Expo + React Native<br/>expo-router · TypeScript"]
    CORE["@bussola/core<br/>tipi · template · operazioni · date"]
    STORE["Store locale<br/>AsyncStorage + file / IndexedDB"]
    UI --> CORE
    UI --> STORE
    STORE --> CORE
  end

  subgraph S["🖥️ Server AI — Node.js (opzionale in demo)"]
    API["POST /api/ai/chat<br/>GET /api/health"]
    TOOLS["Ciclo tool calling<br/>+ validazione operazioni"]
    LLM["Provider compatibile OpenAI"]
    API --> TOOLS --> LLM
  end

  UI -- "messaggi + snapshot del viaggio" --> API
  API -- "risposta + operazioni" --> UI
  STORE -- "backup JSON con allegati" --> FILE["📄 File di backup"]
```

### Perché queste scelte

| Decisione | Motivazione |
| --- | --- |
| **Expo / React Native + TypeScript** | Un solo codice per iOS, Android e web; ecosistema maturo; test immediato nel browser. |
| **Local-first** (AsyncStorage + filesystem / IndexedDB) | Zero costi di backend e zero account per l'MVP; funziona offline; privacy by design. Il modello dati è già pronto per una sincronizzazione futura. |
| **`@bussola/core` condiviso** | Tipi, template delle sezioni, date, validazione, applicazione delle operazioni e viaggio demo vivono in un unico pacchetto usato da app e server: una sola fonte di verità, testabile senza interfaccia. |
| **Server AI sottile e provider-agnostico** | La chiave API non entra mai nell'app. Il server espone solo `/api/ai/chat`, parla `/chat/completions` via `fetch` nativo e funziona con qualsiasi provider compatibile. |
| **Le modifiche AI viaggiano come operazioni** | Invece di far scrivere direttamente il database all'AI, i tool producono una lista di operazioni (`add_item`, `update_item`, …) che l'app convalida e applica con le stesse funzioni pure usate dai test. È sicuro, tracciabile e aggiorna l'interfaccia in tempo reale. |
| **Modalità demo integrata** | Senza chiave API l'app è comunque utile e dimostrabile: il server risponde con un parser italiano deterministico e nessuna chiamata di rete esterna. |
| **Backup JSON autosufficiente** | Un solo file contiene tutto, allegati compresi: ripristino completo anche su un altro dispositivo. |
| **Calendario e UI custom** | Il selettore date è fatto in casa per avere lo stesso aspetto e comportamento su tutte le piattaforme, senza moduli nativi aggiuntivi. |

### Flusso di una richiesta AI

1. L'utente scrive nella chat del viaggio. L'app invia al server la cronologia (ultimi 20 messaggi) e uno snapshot del viaggio (gli URI dei file locali restano sul dispositivo: esce solo il nome).
2. Il server costruisce un prompt di sistema in italiano con data odierna, stato del viaggio e campi consigliati per sezione.
3. Il modello risponde con `tool_calls`; il server li esegue su una copia del viaggio con gli stessi validatori di `@bussola/core`, restituendo al modello l'esito di ogni chiamata (compresi gli errori, così può correggersi).
4. Al termine il server risponde con `{ reply, operations, mode, model }`.
5. L'app convalida le operazioni (`parseOperations`), le applica con `applyOperations` e mostra nella chat l'elenco delle modifiche effettuate. Se qualcosa non è applicabile, viene saltato e segnalato.

Limiti di sicurezza del ciclo: massimo 6 giri di tool, 40 chiamate/operazioni per richiesta, corpo HTTP 512 KB, timeout provider configurabile (default 30 s), storico di 20 messaggi, nessuna chiave o dettaglio sensibile restituito nei messaggi d'errore.

---

## 4. Struttura del repository

```text
bussola/
├── app/                         # App Expo (iOS, Android, Web)
│   ├── app.json                 # Config Expo (nome, icone, splash, plugin, owner/projectId EAS)
│   ├── eas.json                 # Profili EAS Build (development, development-simulator, preview, production)
│   ├── assets/images/           # Icone generate (app, adaptive Android, splash, favicon)
│   └── src/
│       ├── app/                 # Rotte expo-router
│       │   ├── _layout.tsx      # Font, provider, Stack di navigazione
│       │   ├── index.tsx        # Home: ricerca, filtri, lista viaggi, stato vuoto
│       │   ├── settings.tsx     # Server AI, backup, esempio, reset
│       │   └── trip/
│       │       ├── new.tsx
│       │       └── [id]/        # index (dettaglio) · edit · item · sections · assistant · map · import
│       ├── components/          # UI riutilizzabile (Button, Field, Chip, DateField, ItemCard, MapView, PlaceField, Suggestions, PackingSuggestions…)
│       └── lib/
│           ├── store.tsx        # Stato viaggi, persistenza, azioni, sync promemoria
│           ├── i18n.tsx         # I18nProvider, useI18n, translate, persistenza lingua
│           ├── translations.ts  # Catalogo stringhe IT/EN (tipo TranslationKey)
│           ├── attachments.ts   # File: filesystem nativo / IndexedDB web
│           ├── backup.ts        # Export/import JSON con allegati
│           ├── ai.ts            # Client del server AI (invia anche locale)
│           ├── geo.ts           # Client luoghi, percorsi, suggerimenti, import (con cache locale)
│           ├── notifications.ts # Promemoria locali (expo-notifications)
│           ├── settings.ts      # Preferenze e cronologia chat
│           ├── confirm.ts       # Conferme/dialoghi multipiattaforma
│           └── theme.ts         # Colori, tipografia, spaziature, ombre
├── packages/core/               # @bussola/core — logica condivisa e testata
│   └── src/                     # types · locale · templates · dates · trips · operations · sanitize · geo · reminders · packing · demo
├── server/                      # @bussola/server — proxy AI e servizi gratuiti (Node.js)
│   ├── .env.example
│   └── src/                     # main · http · chat · ai · demo · geo · suggest · import · pdf · llm · cache · config + test
├── scripts/                     # mock provider, server anteprima web, postbuild, icone, PDF esempio
├── samples/                     # biglietto-esempio.pdf per provare gli allegati
├── builds/                      # APK scaricati da EAS (ignorata da git)
├── start-bussola-server.cmd     # Windows: doppio clic per avviare il server LAN e vedere l'IP del PC
├── Dockerfile                   # Immagine di produzione del solo server (per hosting online)
├── render.yaml                  # Blueprint Render: server online gratuito (piano Free)
├── docs/
│   ├── PROJECT_STATE.md         # Stato attuale, decisioni, log sessioni, roadmap
│   ├── DEPLOY_ONLINE.md         # Guida: server online gratuito (Render) senza PC accesso
│   ├── I18N.md                  # Internazionalizzazione: come funziona e come estenderla
│   └── screenshots/             # Schermate usate in questo README
├── AGENTS.md                    # Guida operativa da leggere a inizio sessione
└── README.md
```

**Stack e versioni principali** (installate dai `package.json`): Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6, expo-router 58, Node 22+. Nessun framework di stato esterno: lo store è un Context con stato immutabile e salvataggio automatico. L'internazionalizzazione è fatta in casa (catalogo tipizzato + helper localizzati in `@bussola/core`), senza librerie i18n aggiuntive. Il server non ha dipendenze runtime oltre a `@bussola/core`.

---

## 5. Avvio rapido

**Requisiti:** Node.js 22 o superiore e npm. Per provare su telefono: l'app **Expo Go** (SDK 58), una build di sviluppo, oppure l'APK autonomo `preview` (vedi §9). Per compilare per gli store serve EAS Build (account Expo; per iOS anche Apple Developer Program).

```bash
# dalla cartella bussola/
npm install

# Terminale 1 — server AI (parte in modalità demo se non c'è una chiave)
npm run server            # → http://localhost:8787

# Terminale 2 — app in sviluppo
npm run web               # → http://localhost:8081 (si apre nel browser)
npm run app               # → Expo Dev Server: QR code per Expo Go su iOS/Android
```

Al primo avvio l'app è vuota: tocca **Guarda un esempio** per caricare "Parigi in 5 giorni" e provare subito tutto. La lingua dell'interfaccia si cambia in **Impostazioni → Lingua dell'interfaccia** (Italiano / English) e viene ricordata.

![Home al primo avvio](docs/screenshots/home-vuota.jpg)

### Provare la versione web "da produzione"

```bash
npm run build:web         # export statico in app/dist + rifinitura index.html
npm run preview           # → http://localhost:8080 (server statico SPA)
```

### Provare su telefono o emulatore

| Dove | Indirizzo del server AI da impostare in **Impostazioni** |
| --- | --- |
| Browser sul computer | `http://localhost:8787` (predefinito) |
| Simulatore iOS | `http://localhost:8787` (predefinito) |
| Emulatore Android | `http://10.0.2.2:8787` (predefinito su Android) |
| Telefono fisico (stessa rete Wi-Fi) | `http://<IP-del-computer>:8787`, es. `http://192.168.1.10:8787` |

Il server ascolta su `0.0.0.0:8787`: al primo avvio Windows o macOS potrebbero chiedere di autorizzare la connessione in ingresso. In alternativa puoi avviare l'app senza server: la chat mostrerà "server non raggiungibile", ma tutto il resto funziona.

### Telefono fisico con il PC come server (Wi-Fi)

Per usare sul telefono le funzioni online (**Cibo/Pernottamenti**, assistente, ricerca luoghi, percorsi, import):

1. **Avvia il server sul PC**: doppio clic su `start-bussola-server.cmd` nella cartella `D:\bussola` (oppure `npm run server`). Lascia aperta la finestra: stampa l'indirizzo da usare sul telefono, ad esempio `http://192.168.1.138:8787 (Wi-Fi)`.
2. **Stessa rete**: telefono e PC collegati alla stessa Wi-Fi (non usare i dati mobili sul telefono per questa prova).
3. **Firewall**: consenti a Node.js quando Windows lo chiede. Se la rete del PC è impostata su «Privata» e il telefono non si collega, da PowerShell **come amministratore**:
   ```powershell
   New-NetFirewallRule -DisplayName "Bussola server 8787" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8787 -Profile Any
   ```
4. **Nell'app** (APK più recente `builds/bussola-preview-cc927ca4.apk`, che contiene il fix dei suggerimenti): **Impostazioni → Indirizzo del server AI** → `http://<IP-stampato-dal-server>:8787` → **Verifica connessione** (deve dire «Server connesso»). Se è rimasto `10.0.2.2`, l'app mostra un avviso.
5. **Prova dal browser del telefono**: `http://<IP>:8787/api/health` deve rispondere `{"ok":true,...}`. Se non risponde, il problema è rete/firewall/IP, non l'app.
6. **Se l'IP del PC cambia** (DHCP): rileggilo dalla finestra del server o con `ipconfig` e aggiorna l'indirizzo in Impostazioni; per evitarlo assegna al PC un IP fisso dal router (prenotazione DHCP).
7. Il PC deve restare accesso e non in sospensione mentre usi quelle funzioni. Per liberarti del PC serve un server online (§9).

### Script principali

| Comando (dalla root) | Cosa fa |
| --- | --- |
| `npm run server` | Avvia il server AI (porta 8787, legge `server/.env` se presente) e stampa gli indirizzi LAN per il telefono |
| `start-bussola-server.cmd` | Doppio clic su Windows: avvia il server in una finestra dedicata e mostra l'indirizzo da usare sul telefono |
| `npm run app` | Avvia Expo Dev Server (iOS, Android, web) |
| `npm run web` | Avvia Expo in modalità web |
| `npm run build:web` | Genera la build web statica in `app/dist` |
| `npm run preview` | Serve `app/dist` su http://localhost:8080 |
| `npm run mock-ai` | Avvia un finto provider OpenAI (porta 9797) per testare la modalità AI senza chiave |
| `npm test` | Test automatici di core e server (90 test) |
| `npm run typecheck` | Controllo TypeScript di core, server e app |
| `npm run lint` | ESLint dell'app (config Expo) |
| `node scripts/generate-icons.mjs` | Rigenera le icone PNG da SVG (richiede `sharp`, già devDependency) |
| `node scripts/make-sample-pdf.mjs` | Rigenera `samples/biglietto-esempio.pdf` |

---

## 6. Configurare l'assistente AI

### 6.1 Modalità disponibili

| Modalità | Quando | Cosa succede |
| --- | --- | --- |
| **demo** | `AI_API_KEY` mancante in modalità `auto`, oppure `AI_MODE=demo` | Risponde il parser locale del server: nessuna chiamata esterna, nessun costo. |
| **ai** | `AI_API_KEY` presente in modalità `auto`, oppure `AI_MODE=ai` | Il server chiama il provider configurato con tool calling. |

### 6.2 Attivare un modello vero

```bash
# nella cartella server/
cp .env.example .env        # su Windows: copy .env.example .env
```

Poi compila `server/.env`:

```dotenv
AI_MODE=auto
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=sk-...           # la tua chiave, resta solo sul server
AI_MODEL=gpt-4o-mini
PORT=8787
HOST=0.0.0.0
AI_TIMEOUT_MS=30000
CORS_ORIGIN=*
```

Riavvia `npm run server`. In Impostazioni tocca **Verifica connessione**: deve comparire *"Server connesso · modalità AI · modello …"*. Nella chat l'etichetta diventa **Bussola AI**.

Esempi di provider (tutti compatibili con `/chat/completions` e function calling):

| Provider | `AI_BASE_URL` | Esempio `AI_MODEL` | Note |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` | Header extra opzionali via `AI_EXTRA_HEADERS` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Veloce ed economico |
| Ollama (locale) | `http://localhost:11434/v1` | `qwen2.5:7b` o `llama3.1` | `AI_API_KEY=ollama` (valore qualsiasi); il modello deve supportare i tool |
| Altri compatibili | endpoint `/v1` del provider | — | LM Studio, vLLM, Together, ecc. |

> Il modello deve supportare **function calling / tool calling**. Modelli troppo piccoli potrebbero rispondere in testo senza chiamare i tool: in quel caso l'app mostra la risposta ma nessuna modifica viene applicata.

### 6.3 Come lavora il modello (strumenti disponibili)

Il server passa al modello lo stato del viaggio in JSON compatto (id di sezioni ed elementi, campi, note, checklist) e questi tool:

| Tool | Effetto |
| --- | --- |
| `add_section` | Crea una sezione standard (se non già presente) o personalizzata; restituisce `sectionId` |
| `add_item` | Aggiunge un elemento a una sezione (campi, note, `done` per l'inventario) |
| `add_checklist_items` | Aggiunge più elementi in blocco a una checklist, con categoria comune |
| `update_item` | Aggiorna titolo, note, `done` e/o unisce campi (`""` rimuove un campo) |
| `delete_item` | Elimina un elemento |
| `update_trip` | Aggiorna nome, destinazione, date (YYYY-MM-DD o `null`), note |

Il prompt di sistema istruisce il modello a: rispondere sempre in italiano, usare i tool per ogni modifica, non inventare prezzi/orari/conferme, interpretare le date relative rispetto a oggi, riassumere le modifiche fatte. Le operazioni restituite vengono validate (`parseOperations`) e applicate dall'app: se il modello sbaglia un id, il tool restituisce un errore e il modello può correggersi nello stesso scambio.

### 6.4 Comandi della modalità demo

Senza chiave API il parser locale di `server/src/demo.ts` capisce:

- `aggiungi in valigia passaporto, occhiali e crema solare` (anche `aggiungi alla checklist …`)
- `segna il passaporto come fatto`, `spunta il passaporto`, `ho messo il power bank in valigia`
- `aggiungi cena al ristorante Da Mario alla sezione cibo` (crea la sezione standard se manca)
- `aggiungi una nota: ricordarsi l’adattatore`
- `crea sezione regali` (poi ci puoi aggiungere elementi citandola)
- `cosa manca?` / `riepilogo` per lo stato del viaggio e della valigia
- **Saluti e domande** generiche ricevono una spiegazione di cosa può fare la modalità demo.
- **In inglese** (quando la lingua UI è English): `Add adapter and sunglasses to my packing list`, `Mark the power bank as packed`, `I've packed the power bank`, `Add dinner at Da Mario to the food section`, `Add a note: remember the adapter`, `Create a gifts section`, `What's missing?`, `Give me three tips for this trip`. Un viaggio creato in italiano risponde correttamente anche ai comandi inglesi (le sezioni vengono risolte per tipo).

### 6.5 Provare la modalità AI senza chiave (provider finto)

```bash
# Terminale 1
npm run mock-ai            # finto provider OpenAI su http://127.0.0.1:9797/v1

# Terminale 2 — server AI (porta 8787) puntato al finto provider
# macOS/Linux:
AI_BASE_URL=http://127.0.0.1:9797/v1 AI_API_KEY=mock AI_MODEL=mock-gpt npm run server
# Windows PowerShell:
$env:AI_BASE_URL='http://127.0.0.1:9797/v1'; $env:AI_API_KEY='mock'; $env:AI_MODEL='mock-gpt'; npm run server
```

In Impostazioni lascia l'indirizzo predefinito `http://localhost:8787` e tocca **Verifica connessione**: deve comparire *"Server connesso · modalità AI · modello mock-gpt"*. Se hai già un server demo in ascolto sulla 8787, avvia il secondo con `PORT=8788` e usa `http://localhost:8788` nell'app. Il mock crea la sezione **Passeggiate**, aggiunge "Passeggiata a Belém" e spunta il primo elemento non pronto della valigia. Serve solo per test manuali dell'interfaccia.

### 6.6 Sicurezza del server

- La chiave API vive **solo** in `server/.env` (ignorato da git) e non viene mai registrata nei log né restituita nelle risposte d'errore.
- Il server **non ha autenticazione**: pensalo per uso locale/LAN. Se lo esponi su Internet, mettilo dietro un reverse proxy con HTTPS e autenticazione, limita `CORS_ORIGIN` al tuo dominio e aggiungi rate limiting.
- L'app invia al server solo messaggi e dati del viaggio; gli URI dei file locali vengono sostituiti con un segnaposto.

### 6.7 Servizi geografici e suggerimenti (gratuiti, senza chiave)

Oltre alla chat, il server espone endpoint gratuiti che non richiedono alcuna chiave API:

| Endpoint | Cosa fa | Fonte |
| --- | --- | --- |
| `GET /api/geo/search?q=&lang=` | ricerca luoghi/indirizzi | Nominatim (OpenStreetMap) |
| `GET /api/geo/route?from=lat,lng&to=lat,lng&mode=` | distanza e durata (`walking`/`driving`/`cycling`; `transit` = stima) | FOSSGIS/OSRM + fallback locale |
| `POST /api/suggest/food` | piatti tipici + locali vicini | AI (se configurata) → Wikivoyage; locali da Overpass/OSM |
| `POST /api/suggest/stays` | zone consigliate + strutture in zona | AI → Wikivoyage; strutture da Overpass/OSM (stelle OSM) |
| `POST /api/import/booking` | estrazione campi da PDF/link/testo | pdfjs-dist + AI (se configurata) → euristiche |

- Tutte le risposte sono in cache su disco in `server/.data/cache` (ignorata da git): 30 giorni per la geocodifica, 7 giorni per percorsi e suggerimenti, 24 ore per i POI OpenStreetMap. `refresh: true` (pulsante «Aggiorna») forza dati freschi. Anche l'app tiene una cache locale degli ultimi suggerimenti per viaggio.
- **Policy d'uso**: Nominatim e Overpass sono servizi pubblici con limiti di fair use; il server invia uno `User-Agent` dedicato (`GEO_USER_AGENT`), limita le chiamate a Nominatim (1 req/s) e mette tutto in cache. Per un uso pubblico su larga scala conviene self-hostare i servizi o usare provider free tier dedicati.
- **Personalizzazione**: `NOMINATIM_URL`, `ROUTING_URL`, `OVERPASS_URL`, `WIKIVOYAGE_URL_IT`, `WIKIVOYAGE_URL_EN`, `GEO_USER_AGENT`, `GEO_CACHE_DIR` (vedi `server/.env.example`).
- **Prezzi e valutazioni**: nessun listino o recensione gratuita e senza chiave è disponibile; la fascia di prezzo è una stima (da categoria OSM o AI) e le «valutazioni» sono le stelle OSM quando presenti. Le recensioni complete si aprono su Google Maps con un link.
- **Import prenotazione**: il PDF viene inviato al server Bussola (max 10 MB in base64) e resta allegato solo in locale; i link vengono scaricati solo se pubblici (niente localhost/reti private). Senza AI l'estrazione è euristica (data, ora, codice, link, indirizzo).

### 6.8 Usare l'app sul telefono: server sul PC o server pubblico

Le funzioni «online» (assistente, ricerca luoghi, percorsi, suggerimenti Cibo/Pernottamenti, import biglietti) hanno bisogno del **server Bussola** (`server/`). I dati del viaggio, la valigia, i suggerimenti già caricati (cache) e i link Google Maps funzionano anche senza.

| Opzione | Come | Pro | Contro |
| --- | --- | --- | --- |
| **A. Server sul PC (LAN)** — gratis | Doppio clic su `start-bussola-server.cmd` nella cartella del progetto (oppure `npm run server`): il server stampa l'indirizzo, es. `http://192.168.1.138:8787`, da mettere in **Impostazioni → URL server AI** | Nessun costo, nessun account | Il PC deve essere acceso con il server in esecuzione (finestra aperta) e il telefono sulla stessa Wi-Fi; l'IP del PC può cambiare (DHCP) |
| **B. Server pubblico** — gratis o pochi € | Segui `docs/DEPLOY_ONLINE.md`: il progetto è pronto per **Render** piano Free (`Dockerfile`, `render.yaml`, URL HTTPS `https://<servizio>.onrender.com`); in alternativa un VPS o un tunnel dal PC (Cloudflare Tunnel, Tailscale Funnel). Metti l'URL **HTTPS** in Impostazioni | Funziona ovunque ci sia internet, senza PC acceso; l'app gestisce il risveglio del piano gratuito (fino a ~1 minuto al primo contatto) | Serve internet sul telefono e sul server; prima di esporlo pubblicamente aggiungi autenticazione/rate limiting (vedi §6.6) |
| **C. Solo offline (senza server)** | Dati locali, valigia, backup, mappa (tile OSM) e link Google Maps | Zero dipendenze | Assistente, ricerca luoghi, percorsi, suggerimenti automatici e import richiedono il server; si potrebbe aggiungere in futuro un pacchetto di guide/suggerimenti preincluso nell'app |

In ogni caso **serve internet** per i dati «vivi» (OpenStreetMap, Wikivoyage, provider AI, tile della mappa, Google Maps): il server fa da tramite e mette in cache i risultati. Il telefono non chiama mai direttamente quei servizi. Se l'app dice «Non riesco a raggiungere il server AI»: controlla che il server sia in esecuzione, prova dal browser del telefono `http://<IP-del-PC>:8787/api/health` (deve rispondere con `{"ok":true,...}`), verifica che telefono e PC siano sulla stessa Wi-Fi e che l'IP in Impostazioni sia quello attuale (il launcher lo mostra).

---

## 7. Dati, allegati, backup e privacy

### Dove vivono i dati

| Dato | iOS / Android | Web |
| --- | --- | --- |
| Viaggi, sezioni, elementi | `AsyncStorage` (chiave `bussola.trips.v1`, JSON) | `localStorage` (stessa chiave) |
| File allegati | `<Documenti app>/bussola-attachments/<id>_<nome>` (expo-file-system) | Blob in IndexedDB, database `bussola-files`, store `files` |
| Link | URI nel modello dell'elemento | Uguale |
| Lingua dell'interfaccia | `AsyncStorage` (`bussola.settings.locale.v1`) | `localStorage` |
| Indirizzo server AI | `AsyncStorage` (`bussola.settings.aiServerUrl.v1`) | `localStorage` |
| Cronologia chat | `AsyncStorage` (`bussola.chat.v1.<tripId>`, ultimi 40 messaggi) | `localStorage` |

Sul web, svuotare i dati del sito cancella anche i viaggi: usa il backup. Su iOS/Android i dati restano finché l'app non viene disinstallata o si tocca "Cancella tutti i dati".

### Modello dati (semplificato)

```ts
Trip {
  id, name, destination, emoji, color,
  startDate, endDate,            // "YYYY-MM-DD" | null
  notes, sections[], createdAt, updatedAt
}

Section {
  id, type,                      // flights | lodging | transport | food | tickets | inventory | notes | custom
  title, icon, items[], createdAt, updatedAt
}

Item {
  id, title, done,               // done conta solo nelle checklist (inventario)
  fields: Record<string,string>, // campi dinamici: { airline, from, date, confirmation, ... }
  notes, attachments[], createdAt, updatedAt
}

Attachment {
  id, name, mimeType, size,
  kind: 'file' | 'link',
  uri,                           // file locale / idb://<id> / URL
  createdAt
}
```

- Le date sono stringhe ISO `YYYY-MM-DD` interpretate come date locali; i campi data (`date`, `checkIn`, `checkOut`) vengono mostrati in italiano nelle card (es. "16 gen 2027").
- Ogni modifica esterna (storage, backup, richiesta AI) passa da `sanitizeTrip` / `parseOperations`: i dati sporchi non rompono l'app.
- `updatedAt` viene aggiornato a ogni modifica; i viaggi sono ordinati per stato e data.

### Backup

```json
{
  "app": "bussola",
  "version": 1,
  "exportedAt": "2026-12-26T19:31:00.000Z",
  "trips": [ /* viaggi completi */ ],
  "files": {
    "att_…": { "name": "biglietto.pdf", "mimeType": "application/pdf", "base64": "JVBERi0x…" }
  }
}
```

- **Esporta** (Impostazioni → Backup e dati): sul web scarica `bussola-backup-AAAAMMGG-HHMM.json`; su telefono apre il menu di condivisione di sistema. Se un file non è più disponibile viene segnalato e il backup prosegue senza di esso.
- **Importa**: seleziona un file `.json` esportato da Bussola, valida struttura e versione, ricrea gli allegati (filesystem o IndexedDB) e — dopo conferma — sostituisce i viaggi attuali. I file dei viaggi rimossi vengono eliminati.
- Formato versionato (`version: 1`): eventuali migrazioni future hanno un punto d'ingresso unico.

### Privacy

- Nessun account, nessun analytics, nessuna pubblicità, nessun tracciamento.
- Senza server AI configurato, l'app non effettua richieste di rete.
- Con l'AI attiva, al server arrivano solo i dati del viaggio e i messaggi della chat; il provider scelto li elabora secondo la propria policy.

---

## 8. Test e verifiche

```bash
npm test            # 43 test @bussola/core + 47 test @bussola/server = 90 test
npm run typecheck   # core + server + app, TypeScript strict
npm run lint        # ESLint (app)
npm run build:web   # export web di produzione
```

Cosa coprono i test automatici:

- **`@bussola/core`** (43): parsing e formattazione date italiane e inglesi, intervalli, stati del viaggio in IT/EN, durata; operazioni (aggiunta, modifica con merge e rimozione campi, eliminazione, sezioni, `updateTrip` con correzione date, operazioni non valide saltate, nessuna mutazione dell'originale, etichette IT/EN); parsing difensivo di operazioni e link; titoli delle sezioni standard localizzati vs rinomine personalizzate, migrazione dei dati legacy (`titleIsCustom`), template EN; viaggio demo IT/EN; `sanitizeTrip` su dati sporchi; ordinamento e ricerca IT/EN; **geo** (distanza in linea d'aria, stime, formattazione, URL Google/Apple Maps e percorso multi-tappa, base del viaggio); **promemoria** (calcolo data/ora, offset, etichette) e **promemoria intelligenti** (valigia, check-in volo, partenza, check-out); **lista valigia** (catalogo, stagione, durata, mare/montagna, IT/EN) e **voci extra meteo**; **migrazione «Biglietti» → «Prenotazioni e visite»**; **riconoscimento server locale/online** (`isLocalServerUrl`); **timeline** (eventi da tutte le sezioni, ordinamento, prossimo evento, date del viaggio); **budget** (parsing importi, preventivato vs speso per categoria, per persona, `formatMoney`); **calendario `.ics`** (eventi fissi, escaping, nome file); **meteo** (etichette WMO IT/EN); sanitize/operations di `geo`, `reminder`, `catalogId`, `travelers`, `expenses`, `ai`.
- **`@bussola/server`** (47): parser demo italiano e inglese; ciclo AI con provider finto; HTTP; **geo** (ricerca Nominatim con cache e validazione, routing OSRM con cache/fallback/stima e **geometria del percorso**, mezzi pubblici); **suggerimenti** (Wikivoyage elenchi/prosa/template, Overpass ordinato per distanza, fallback AI→Wikivoyage, cache e refresh, `priceLevel`/stelle OSM, **preferenze stile/budget**); **meteo** (Open-Meteo normalizzato + cache); **import prenotazione** (euristiche data/ora/codice/link, PDF con testo, PDF scansionato, link pubblico/privato, estrazione AI, **OCR immagine iniettabile** ed errori localizzati); endpoint HTTP integrati.

Verifica manuale end-to-end eseguita sulla build web (Chromium):

- caricamento del viaggio di esempio, cambio sezione, spunta in checklist, persistenza dopo reload;
- creazione elemento con categoria/quantità, salvataggio rapido e allegato **PDF** caricato (salvato in IndexedDB, riaperto dai metadati);
- backup: export scaricato, contenuto verificato (viaggio + PDF in base64), import dopo aver cancellato IndexedDB e alterato i dati → viaggio e file ripristinati;
- nuovo viaggio dal form con calendario, emoji, colore e sezioni iniziali;
- gestione sezioni: rinomina, creazione personalizzata con emoji, riordino, eliminazione;
- assistente in modalità demo (aggiunta elementi, operazioni mostrate in chat e applicate al viaggio);
- modalità AI con il provider finto (`npm run mock-ai`): stato "AI connessa · mock-gpt", tool call multipli, sezione e elemento creati, valigia aggiornata, markdown renderizzato;
- **interfaccia in inglese** (Chrome headless, 1000×850): cambio lingua da Impostazioni, home, viaggio demo, tab, campi e note in inglese, assistente demo EN, persistenza di lingua e dati dopo reload; nessun errore in console;
- **Sessione 4 — nuove funzioni (Chrome headless via CDP, server reale su localhost:8787 in modalità demo)**:
  - tab **Prenotazioni e visite**: card con chip distanza dalla base («~ 3,5 km · 46 min a piedi») e promemoria («1 giorno prima»), pulsante «Importa biglietto»; scheda Museo del Louvre con «Promemoria» (preset selezionato) e «Luogo e mappa» (mappa Leaflet, «Indicazioni» a piedi/auto/mezzi, «Apri in Google Maps»);
  - **Mappa del viaggio**: 7 luoghi (base + elementi geolocalizzati) su mappa interattiva, elenco con distanze e indicazioni;
  - **Cibo**: apertura «Cosa mangiare» → 3 piatti da Wikivoyage (prosa) + 12 locali OSM reali attorno all'hotel, con tipo, fascia di prezzo, distanza dal centro e dall'hotel, link Mappa/Recensioni; filtri costo (€ → 3 risultati), distanza dal centro (≤500 m → 0 perché i locali sono attorno all'hotel), distanza dall'hotel (≤1 km → 12), con valutazioni (0 + messaggio «Nessuna proposta»), azzeramento; aggiunta di un piatto e di un locale → elementi salvati (il locale con coordinate);
  - **Pernottamenti**: apertura «Dove dormire» → 12 strutture OSM (es. Hôtel Victoria Châtelet, 3 stelle OSM, €€, 500 m dal centro / 3,0 km dall'hotel), messaggio «Nessuna zona consigliata» per Parigi senza AI; filtro costo € → 0 risultati; aggiunta struttura → elemento con coordinate e note stelle/fascia;
  - **Inventario**: «Lista predefinita» con 51 suggerimenti invernali per Parigi (categorie, «Aggiungi tutti»), filtro categoria Documenti, aggiunta singola (Passaporto o carta d'identità, catalogId passport) e «Aggiungi tutti» → 61 elementi totali, messaggio di completamento;
  - **Import biglietto da testo**: testo con data/ora/indirizzo/codice/link → form precompilato (14 febbraio 2027, 10:30, CASTELLO-77, Piazza Castello, Milano), salvataggio con promemoria 1440 min e allegato;
  - **Modifica prenotazione**: ricerca luogo «Castello Sforzesco Milano» → risultato Nominatim selezionato, mappa e indicazioni, promemoria cambiato a «3 ore prima» → salvato con `geo` (45.4703, 9.1781) e `reminder.minutesBefore = 180`;
  - **Inglese**: tab «Bookings & visits», scheda «What to eat», filtri COST/FROM CENTRE/FROM HOTEL/REVIEWS, chip «1 day before»/«3 hours before» e distanze «on foot»; **0 errori console**;
  - import PDF reale con `samples/biglietto-esempio.pdf` via API → data 2027-01-16 e titolo dal nome file (euristica senza AI).
- **Sessione 6 — fix suggerimenti su telefono** (Chrome headless via CDP, build web, server demo): con URL server irraggiungibile (`http://10.0.2.2:8787`, l'alias dell'emulatore) «Cosa mangiare» mostra l'errore in **6,2 s** con «Riprova» e «Impostazioni» e nei **9 s** successivi non parte nessuna nuova richiesta (niente loop); «Riprova» fa un solo nuovo tentativo; con il server su `http://localhost:8787` i risultati arrivano in **1,2 s** (48 locali, 6 piatti); «Dove dormire» carica 48 strutture; **0 errori console**.

**Non verificato in questo ambiente:**

- **iOS**: nessuna build iOS prodotta né provata su dispositivo (serve un account Apple Developer Program attivo e accesso interattivo all'Apple ID; su Windows non è possibile compilare localmente).
- **Android su dispositivo fisico**: le build EAS `development` e `preview` sono state prodotte e scaricate (APK validi, vedi §9) ma non installate/provate su un telefono o emulatore reale in questo ambiente (niente adb/emulatore). La verifica funzionale resta quella sulla build web.
- **Notifiche locali su dispositivo**: pianificazione e permessi (expo-notifications) sono implementati e compilati nella nuova build, ma non c'è stato modo di osservare la consegna di una notifica su un telefono/emulatore reale; sul web le notifiche locali non sono supportate (il promemoria resta salvato).
- **AI reale** (provider con chiave): nessuna chiamata con chiave vera; i percorsi AI di suggerimenti e import sono coperti dai test con provider finto; la verifica E2E ha usato i fallback gratuiti (Wikivoyage, Overpass, euristiche).
- **PDF scansionati** (solo immagini): l'import automatico richiede testo selezionabile; per le scansioni si allega il PDF e si compila a mano (OCR non incluso).

---

## 9. Build e pubblicazione

### App (iOS e Android) con EAS

Il progetto è già collegato a EAS: **@zimogre/bussola** (`projectId` in `app/app.json` → `extra.eas.projectId`), repository Git inizializzato e `expo-dev-client` installato. I profili sono in `app/eas.json`:

| Profilo | Cosa produce | Da sapere |
| --- | --- | --- |
| `development` | APK Android (e IPA iOS) con **development client** | Installabile subito, ma per funzionare richiede il Metro server del PC (`npm run app` / `npx expo start --dev-client`) sulla stessa rete. Su iOS serve Apple Developer Program. |
| `development-simulator` | Build per **simulatore iOS** | Nessuna firma Apple, ma serve un Mac con simulatore. |
| `preview` | **APK Android autonomo** (bundle JS incluso) | Funziona senza PC, senza Expo Go e senza Metro: è l'app vera, da installare con "Installa da origini sconosciute". Su iOS è ad hoc: Apple Developer Program + dispositivo registrato (`npx eas device:create`). |
| `production` | AAB per Google Play / IPA per App Store e TestFlight | Richiede account Google Play e Apple Developer Program; `autoIncrement` attivo. |

Comandi (da `D:\bussola\app`; `eas-cli` è già tra le devDependency della root):

```bash
npx eas login                                  # oppure EXPO_TOKEN nell'ambiente
npx eas build -p android --profile development # APK development client
npx eas build -p android --profile preview     # APK autonomo
npx eas build -p ios --profile development     # interattivo: Apple ID + 2FA + registrazione dispositivo
npx eas build -p ios --profile production      # build store / TestFlight
npx eas build:list --platform android --limit 5 --non-interactive   # stato build
npx eas build:download --build-id <id>         # scarica l'artefatto
```

Note operative:

- **EAS compila dal commit Git**: committa le modifiche prima di lanciare una build (il progetto ignora `node_modules/`, `dist/`, `.expo/`, `app/android/`, `app/ios/`, `builds/`).
- **Firma Android**: EAS ha generato e custodisce il keystore; va conservato (le build future devono usare lo stesso).
- **Firma iOS**: la distribuzione interna richiede Apple Developer Program attivo, accesso Apple ID con 2FA e UDID dell'iPhone registrato. In ambienti non interattivi (CI/agenti) la build iOS fallisce finché le credenziali non sono configurate.
- **Moduli nativi Sessione 4**: `expo-notifications`, `react-native-webview`, `expo-build-properties` (cleartext LAN per il server locale) sono inclusi in `app.json` e nelle build `preview` da `ca5ff4af…` in poi (che includono anche il catalogo valigia da 209 voci). Dalla Sessione 10 si aggiunge **`expo-haptics`** (feedback aptico) e il profilo `preview` di `eas.json` imposta `EXPO_PUBLIC_AI_SERVER_URL` sul server online.
- **Build Sessione 10**: `2cc27dd2-d3a6-4e22-833b-25a2dffc1889` (27/12/2026 20:57→21:13 UTC, ~16 min, nonostante l'avviso EAS di servizio degradato per Android); APK scaricato in `builds/bussola-preview-2cc27dd2.apk` (101,3 MB) con verifica del bundle: contiene `bussola-server-e8av.onrender.com` e le nuove stringhe (`Budget e spese`, `Documenti del viaggio`, `Piano del viaggio`, `Preferenze suggerimenti`, `Cosa manca`).
- **Rate limit Maven Central (429) e soluzione**: i primi sei tentativi (`fd941920…`, `88a4626b…`, `20548f29…`, `0ed6ad07…`, `94432d66…`, `193f1a85…`) sono falliti in fase Gradle con `429 Too Many Requests` da `repo.maven.apache.org` sugli AAR precompilati dei moduli Expo. **Soluzione**: in `app/package.json` c'è `"expo": { "autolinking": { "buildFromSource": [".*"] } }` — i moduli Expo vengono compilati dal sorgente (presente in `node_modules`) invece di scaricare gli AAR da Maven Central; resta anche il plugin `app/plugins/withMavenCache.js`. Con questa configurazione la build `preview` `ca5ff4af-4b55-4079-9a14-bdcf69d4edf1` è arrivata a **FINISHED** in ~22 minuti.
- **Artefatti locali** (scaricati con `eas build:download` e copiati a mano in `builds/`):
  - `builds/bussola-preview-ec531b6a.apk` — **101,3 MB**, build `ec531b6a-adc8-476a-ba7d-925b5e02d361` (commit `cf60b6a`, 27/12/2026 21:25→21:42 UTC, ~16 min), autonomo, bundle `assets/index.android.bundle` 3,58 MB; **Sessione 10 completa** (Oggi, Piano, mappa del giorno con percorso, Budget, Documenti QR, meteo, OCR foto, tema scuro, onboarding, skeleton, haptics, bottom sheet, ecc.) con **URL del server online già preimpostato** (`EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com` nel profilo `preview` di `eas.json`), `expo-haptics` incluso e **fix grafico TripCard** (barra valigia sotto le icone delle sezioni, a tutta larghezza); sha256 `4aa2646568628a51fd4300544e354c8e7e3ecf304687c4f8d34657c838597d2c`; link EAS: https://expo.dev/artifacts/eas/r_tucOxbp8yJyhaqo3rHRSBJvQDFTg6ztou4erP3IJM.apk — **APK più recente, da installare sul telefono**.
  - `builds/bussola-preview-2cc27dd2.apk` — 101,3 MB, build `2cc27dd2-d3a6-4e22-833b-25a2dffc1889` (commit `83bb5de` + fix OCR `056fbf6`, 27/12/2026, ~17 min); Sessione 10 completa ma con la sovrapposizione barra valigia/icone nella TripCard (corretta in `ec531b6a`); sha256 `99e1058e5705bf8b028f72b2a3bef9dc8363e70558363dcd666495911c31927a`; link EAS: https://expo.dev/artifacts/eas/1T2sev0s-klYWjbUTrxn5YpvJIu1l4YCv-IvrkUSibk.apk (superato).
  - `builds/bussola-preview-cc927ca4.apk` — **101,1 MB**, build `cc927ca4-5924-42f5-9ae6-0ae2c92eb61b` (commit `02387e9`, 27/12/2026, ~16 min), autonomo, bundle `assets/index.android.bundle` 3,18 MB; **include il fix dei suggerimenti** (nessun loop di retry, errore in ~6 s con «Riprova»/«Impostazioni», avviso `10.0.2.2` in Impostazioni) oltre a moduli Sessione 4 e catalogo valigia 209 voci; sha256 `d1228f696f4ac506d100bce5b7a137f80fae02f9e2abecbd49066a2ef00cdf6a`; link EAS: https://expo.dev/artifacts/eas/dgyrVuX6w8J4nMmbeZtj7zy_XUF5Vd8-XhkoBHGT2YA.apk (superato dalla build Sessione 10).
  - `builds/bussola-preview-ca5ff4af.apk` — 101,1 MB, build precedente (commit `23a03ac`, moduli Sessione 4 + catalogo 209 voci ma **senza** il fix dei suggerimenti: contiene ancora il loop di retry); sha256 `bd9f776c8214170a09cb306a8131babc83e16bffb36f889d81fc3416f3989790`; link EAS: https://expo.dev/artifacts/eas/Vp-4hCkOXyh0E0Qt8QQUhgDgREWipe5tuPr2Wyi8mpc.apk
  - `builds/bussola-preview-45672de4.apk` — 99,5 MB, autonomo v1 senza moduli Sessione 4, sha256 `3a3d211445580bf0afabda59d7361d347f56c2b99cfddb816e649195e8d0a785`
  - `builds/bussola-development-752c92d9.apk` — 265,2 MB, development client (Sessione 3), sha256 `81378c4ea830b8403a4d63cf68bb6c02aa6d8db7f76f372289d26646d6b43c9e`
- **Server sul telefono**: in `preview` l'app funziona senza PC per dati locali, valigia, mappa già in cache e link Google Maps, ma **assistente, ricerca luoghi, percorsi, suggerimenti e import** hanno bisogno del server Bussola: da un telefono fisico `localhost`/`10.0.2.2` non funziona, quindi imposta in **Impostazioni** `http://<IP-del-PC>:8787` (PC e telefono sulla stessa Wi-Fi, `npm run server` attivo; senza chiave il server risponde in demo). Per una build destinata a più utenti serve un server pubblico HTTPS, predefinibile con `EXPO_PUBLIC_AI_SERVER_URL` al momento della build.
- **«Cosa mangiare» / «Dove dormire» che girano a vuoto sul telefono** (diagnosi 27/12): due cause sovrapposte. (1) L'app su un telefono fisico usa di default l'indirizzo dell'emulatore `http://10.0.2.2:8787`, che da un telefono reale non è raggiungibile: serve l'IP del PC nella stessa Wi-Fi. (2) Nelle build fino alla `ca5ff4af` la scheda dei suggerimenti, dopo un errore di rete, ripartiva automaticamente all'infinito (effetto di caricamento che non registrava il tentativo fallito): il risultato era lo spinner continuo. **Corretto nel codice del 27/12**: preflight `/api/health` con timeout di 6 s, un solo tentativo automatico per richiesta, errore con URL e istruzioni + pulsanti «Riprova» e «Impostazioni», avviso in Impostazioni se su telefono è ancora configurato `10.0.2.2`. **Il fix è incluso nel nuovo APK `builds/bussola-preview-cc927ca4.apk`** (la `ca5ff4af` contiene ancora il vecchio loop: va sostituita). Promemoria per l'APK nuovo: telefono e PC sulla stessa Wi-Fi; `start-bussola-server.cmd` (o `npm run server`) stampa l'IP del PC; porta 8787 consentita nel firewall; in Impostazioni `http://<IP>:8787` → «Verifica connessione»; dal browser del telefono `http://<IP>:8787/api/health` deve rispondere `{"ok":true,...}`.
- **Aggiornamenti**: non è configurato EAS Update (OTA); ogni modifica al codice richiede una nuova build/APK.
- Icone e splash sono già generate in `app/assets/images/` (rigenerabili con `node scripts/generate-icons.mjs`).

### Server AI

- È un normale processo Node 22: `npm install && npm run server` (con le variabili d'ambiente del `.env`).
- Può girare su qualsiasi VPS, container o piattaforma Node; esponilo dietro HTTPS e, prima di aprirlo a utenti pubblici, aggiungi autenticazione e rate limiting (vedi §6.6).
- Verifica rapida: `GET /api/health` → `{ "ok": true, "service": "bussola-ai", "mode": "ai", "model": "…" }`.

### Server online gratuito (senza PC accesso)

- **✅ Attivo dal 27/12/2026: https://bussola-server-e8av.onrender.com** — in Impostazioni → URL server AI incolla questo indirizzo (HTTPS). Servizio Render `bussola-server-e8av` (`srv-dcomtvcipgvc7381kiog`), blueprint `bussola` (`exs-dcomttuk1f9s73c87db0`), repo GitHub pubblico https://github.com/simone-garzia/bussola, regione Francoforte, piano **Free**, modalità **demo** (nessuna `AI_API_KEY`). Verificati: `/api/health`, ricerca luoghi, percorsi, suggerimenti Cibo (piatti Wikivoyage + locali OSM), Pernottamenti (strutture OSM), import prenotazione, chat demo.
- Il server Bussola può girare su un hosting gratuito con HTTPS: così **tutte** le funzioni online (suggerimenti Cibo/Pernottamenti, assistente, ricerca luoghi, percorsi, import) funzionano dal telefono anche con i dati mobili e con il PC spento.
- **Suggerimenti online**: dal worker Render l'endpoint principale Overpass (`overpass-api.de`) non rispondeva; il server ora prova in cascata più specchi pubblici (`overpass.private.coffee`, `overpass.openstreetmap.fr`, `maps.mail.ru`) — commit `8358516` — ed espone `OVERPASS_URL=https://overpass.private.coffee/api/interpreter` tra le variabili d'ambiente del servizio. Per questo Parigi restituisce 3 piatti + 12 locali e Siena 8 strutture.
- Nel repository sono pronti `Dockerfile` (immagine Node 22 del solo server, ~110 MB di dipendenze) e `render.yaml` (Blueprint **Render** piano Free: 750 h/mese, 512 MB RAM, 5 GB banda, nessuna carta richiesta; il servizio va in pausa dopo 15 minuti senza traffico e si risveglia in ~1 minuto).
- Procedura completa passo-passo (GitHub → Render → verifica → collegamento dell'app, aggiornamenti, sicurezza, limiti, alternative): **[`docs/DEPLOY_ONLINE.md`](docs/DEPLOY_ONLINE.md)**. Dopo un `git push` su `main` il deploy può partire da solo (autoDeploy); in alternativa `render deploys create srv-dcomtvcipgvc7381kiog --confirm` o *Manual Deploy* dal pannello Render.
- L'app riconosce se l'indirizzo è locale o online (`isLocalServerUrl`): verso un server online aspetta fino a ~75 s il risveglio, mostra un messaggio di attesa dedicato e usa timeout più lunghi per chat e import. Per preimpostare l'URL nella build: variabile `EXPO_PUBLIC_AI_SERVER_URL` al momento della build EAS. L'APK `cc927ca4` è precedente a questi adattamenti: con il server online in pausa, il primo controllo può scadere in 6 s → riprovare dopo 30–60 s.

### Web app / PWA (online, installabile sulla schermata Home)

- **URL pubblico: https://bussola-web.onrender.com** — Render Static Site gratuito `bussola-web` (`srv-dcoou46c6qcc738trvng`), repo `simone-garzia/bussola`, branch `main`, build command `npm ci && npm run build:web`, publish directory `app/dist`, variabile `EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com`, rewrite `/* → /index.html` per i deep link. Descritto anche in `render.yaml`.
- **Build locale**: `npm run build:web` esporta `app/dist` e poi `scripts/postbuild-web.mjs` rifinisce `index.html` (viewport `viewport-fit=cover`, manifest, apple-touch-icon, icone 192/512, `theme-color` dinamico dal tema dell'app), copia `app/public/` (icone generate con `node scripts/generate-web-icons.mjs`), genera `sw.js` con precache di tutti i file (cache `bussola-web-<hash>`, pulizia vecchie cache all'attivazione) e `404.html` per i deep link.
- **Installazione su iPhone**: Safari → Condividi → «Aggiungi alla schermata Home». Nessun account Apple, nessuna scadenza, nessun PC acceso.
- **Limiti web**: niente notifiche locali né haptics; allegati in IndexedDB; condivisione file tramite download/Web Share. Per l'app nativa su iPhone serve ancora Apple Developer Program (vedi sopra e §10).

---

## 10. Limiti attuali e roadmap

### Limiti noti dell'MVP

- **Nessuna sincronizzazione tra dispositivi**: i dati sono locali + backup manuale.
- **Server AI senza autenticazione**: adatto a LAN o dietro proxy protetto.
- **Modalità demo** con comandi limitati (niente consigli di viaggio generati, niente comprensione libera).
- L'AI non può creare allegati file né modificare le date di tutti i campi in modo strutturato (per le date dei voli aggiorna i campi testuali).
- **App nativa iOS**: non ancora prodotta; senza Apple Developer Program (99 $/anno) Apple non consente installazioni permanenti di app native su iPhone. In alternativa gratuita c'è la **web app/PWA** https://bussola-web.onrender.com (Safari → Aggiungi alla schermata Home): mancano solo notifiche locali e haptics.
- La condivisione di un viaggio è testuale (riepilogo via pannello di sistema) più il backup JSON; non c'è ancora collaborazione in tempo reale né link web condiviso.
- Il backup con molti allegati può diventare grande (base64, ~33% in più) e viene costruito in memoria.
- Tema chiaro/scuro/sistema disponibile; interfaccia in italiano e inglese (contenuti utente e chat non tradotti). Il tema scuro richiede una build aggiornata dell'app (i temi nativi `userInterfaceStyle` sono automatici).
- **OCR**: supporta foto/screenshot (JPG, PNG, WebP, BMP, GIF, TIFF fino a 8 MB); i PDF scansionati senza testo selezionabile richiedono ancora di incollare il testo. Il primo OCR su Render può richiedere più tempo (download del modello linguistico).
- Web: i dati dipendono da localStorage/IndexedDB del browser; la dimensione degli allegati è limitata a 20 MB per file. La PWA funziona offline per l'app shell, ma notifiche locali, haptics e condivisione file nativa non sono disponibili nel browser; la prima richiesta al server online dopo la pausa di Render può richiedere 30–60 s.
- **Distribuzione mobile**: l'APK `preview` Android è fuori dal Play Store (sideload) e senza aggiornamenti OTA; iOS richiede Apple Developer Program; nessuna build è ancora stata provata su un dispositivo fisico.
- **Filtri e dati disponibili**: il filtro costo usa la fascia stimata; «Con valutazioni» mostra solo elementi con stelle OSM (strutture) o valutazioni AI, quindi per i ristoranti OSM può dare 0 risultati. Non ci sono recensioni testuali né prezzi reali in tempo reale.
- **Suggerimenti senza AI**: dipendono da Wikivoyage e OpenStreetMap. Per destinazioni con pagine-divisione (es. Parigi su Wikivoyage IT) le «zone consigliate» possono mancare; i piatti ricavati da sezioni in prosa hanno titoli derivati dal testo. Con una chiave AI i testi sono più curati.
- **Notifiche locali**: solo su iOS/Android (sul web il promemoria è salvato ma non invia avvisi); usano data/ora e fuso del dispositivo. Non sono ancora state osservate su un telefono reale.
- **Server necessario per le funzioni online**: ricerca luoghi, percorsi, suggerimenti e import richiedono il server Bussola raggiungibile; offline restano i dati già in cache e i link Google Maps. La mappa Leaflet richiede internet per le tile OpenStreetMap.

### Prossimi passi suggeriti (in ordine di valore)

1. **Sincronizzazione cloud opzionale** (es. Supabase/Postgres + Storage) con conflitti risolti per `updatedAt`, lasciando il local-first come modalità offline, e link web condiviso del viaggio.
2. **OCR anche sui PDF scansionati** (rendering pagina → OCR), inoltro email (stile TripIt) e riconoscimento automatico di voli/treni/hotel verso la tab giusta.
3. **Azioni direttamente dalla notifica** (es. «Ho fatto il check-in», «Valigia pronta») e scelta dei promemoria automatici per viaggio.
4. **Ottimizzazione dell'ordine tappe** sulla mappa del giorno e export PDF del piano.
5. **Campi personalizzati anche nelle sezioni standard** e template di viaggio salvabili/riutilizzabili.
6. **Altre lingue** oltre a italiano e inglese; revisione accessibilità con screen reader reali e testi ingranditi.
7. **Test end-to-end** (Maestro o Detox) e pipeline CI con typecheck, lint, test, build web.
8. **Autenticazione e quota sul server AI** prima di una distribuzione pubblica; valutare hosting always-on per evitare il risveglio di Render.

---

*Bussola 1.0.0 — progetto realizzato con Expo / React Native, TypeScript e un server AI compatibile OpenAI.*
