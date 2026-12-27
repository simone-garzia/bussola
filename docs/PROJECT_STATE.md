# Stato del progetto Bussola

> **Documento vivo — punto di partenza di ogni sessione.** Leggilo dopo `AGENTS.md`.
> A fine sessione aggiorna: data, snapshot, verifiche, log sessioni, backlog.
>
> **Ultimo aggiornamento:** 2026-12-27 · **Versione:** 1.0.0 (MVP + IT/EN + EAS + luoghi/mappa, prenotazioni con promemoria e import, suggerimenti con filtri, valigia predefinita) · **Percorso:** `D:\bussola`

---

## 1. Stato in una schermata

**Fase attuale:** MVP completo e funzionante, verificato end-to-end sulla build web. UI e assistente disponibili in **italiano e inglese**. Il 27/12/2026 il progetto è stato collegato a **EAS** (`@zimogre/bussola`, repo Git, `expo-dev-client`) con le prime **build Android** `development` e `preview`; nella **Sessione 4** sono state aggiunte: luoghi geolocalizzati con mappa Leaflet, distanze e indicazioni Google Maps; tab **Prenotazioni e visite** con promemoria locali e **import biglietti** (PDF/link/testo); **suggerimenti automatici con filtri** in Cibo e Pernottamenti (Wikivoyage + OpenStreetMap + AI opzionale); **lista valigia predefinita**. Nella **Sessione 9** è andato online il server fisso su Render (`https://bussola-server-e8av.onrender.com`). Nella **Sessione 10** (27/12/2026) sono state implementate tutte le proposte F1–F13 e U1–U9: **vista Oggi**, **Piano giorno per giorno**, **mappa del giorno con percorso reale**, **budget e spese**, **documenti con QR**, **promemoria estesi automatici**, **ricerca/filtri/riordino nelle sezioni**, **export .ics**, **meteo** (Open-Meteo) con valigia adattiva, **undo AI + badge AI + preferenze suggerimenti**, **OCR foto/screenshot**, **condivisione viaggio** (riepilogo testuale; sync multi-dispositivo ancora da fare), **viaggiatori**, **tema scuro** (Sistema/Chiaro/Scuro), **home riorganizzata**, **skeleton/transizioni animate**, **haptics**, **accessibilità**, **bottom sheet**, **layout responsive**, **onboarding** e **restyling**. Nella **Sessione 11** (27/12/2026), non essendoci un account Apple Developer per la build iOS nativa, è stata pubblicata la **web app/PWA gratuita** su Render Static Site (**https://bussola-web.onrender.com**) installabile su iPhone dalla schermata Home (Safari → Condividi → Aggiungi alla schermata Home), con service worker offline, manifest, icone e server online preimpostato.

| Area | Stato | Note |
| --- | --- | --- |
| Viaggi (CRUD, date, copertina, ricerca, filtri, stati) | ✅ Fatto | Calendario custom, stato automatico, ordinamento |
| Sezioni componibili (7 standard + personalizzate) | ✅ Fatto | Aggiungi / rinomina / riordina / elimina; max 20; «Biglietti» → «Prenotazioni e visite» con migrazione automatica |
| Inventario con checklist, avanzamento e **lista predefinita** | ✅ Fatto | Spunta dalla lista, salvataggio rapido; catalogo di **209 voci** in 10 sezioni (Documenti, Soldi, Elettronica, Vestiario, Letto e riposo, Trekking e sport, Bagno e igiene, Salute, Bagaglio, Varie), «Aggiungi tutti», voci custom |
| **Luoghi, mappa e distanze** | ✅ Fatto | Ricerca Nominatim, coordinate su `Item.geo`, anteprima Leaflet, chip «~ km · min a piedi» dalla base, indicazioni Google Maps (piedi/auto/mezzi), schermata Mappa del viaggio |
| **Prenotazioni e visite: promemoria e import** | ✅ Fatto | Promemoria locali (expo-notifications) con preset/custom; import da PDF (pdfjs), link pubblico o testo con AI (se configurata) o euristiche; il PDF resta allegato |
| **Suggerimenti automatici con filtri (Cibo, Pernottamenti)** | ✅ Fatto | Piatti/zone da AI o Wikivoyage; locali/strutture reali da OpenStreetMap (Overpass); filtri costo, distanza dal centro, distanza dall'hotel, con valutazioni; cache server + locale; «Aggiorna» |
| **Robustezza rete suggerimenti (fail-fast, no loop)** | ✅ Fatto (Sessione 6) | Preflight `/api/health` 6 s, un solo tentativo automatico per richiesta, errore con URL + «Riprova»/«Impostazioni»; richiede una nuova build APK per il telefono (la `ca5ff4af` ha ancora il vecchio loop) |
| **Mappa del viaggio** | ✅ Fatto | Marker di base ed elementi geolocalizzati, elenco con distanze e indicazioni |
| **Sessione 10 — Vista «Oggi» (F1)** | ✅ Fatto (da provare su APK) | `trip/[id]/today`: impegni di oggi, prossimo evidenziato con conto alla rovescia, codice e indicazioni; countdown + «Cosa manca» per i viaggi futuri; card «In corso» in home |
| **Sessione 10 — Piano giorno per giorno (F2)** | ✅ Fatto | `trip/[id]/plan`: selettore giorni, eventi ordinati, tempi a piedi tra tappe, flessibili mattina/pomeriggio/sera, avviso «Giornata intensa»; Cibo e personalizzate con Data/Ora facoltative |
| **Sessione 10 — Mappa del giorno e percorso (F3)** | ✅ Fatto | Filtro giorno, pin numerati, polilinea OSRM (`geometry` in `/api/geo/route`), totali, Google Maps multi-tappa (`googleMapsRouteUrl`) |
| **Sessione 10 — Budget e spese (F4, F13)** | ✅ Fatto | `trip/[id]/budget`: preventivato vs speso, per persona, categorie, spese per giorno, aggiunta/modifica/eliminazione in bottom sheet; numero viaggiatori |
| **Sessione 10 — Documenti del viaggio (F5)** | ✅ Fatto | `trip/[id]/documents`: file/link/codici con ricerca e filtri, apertura allegati, QR ingrandito offline (qrcode-generator) da codice o link |
| **Sessione 10 — Promemoria estesi (F6)** | ✅ Fatto | `collectSmartReminders` in core + `syncReminders`: check-in volo 24 h, partenza 3 h, check-out 08:00, «Prepara la valigia» giorno prima 18:00 |
| **Sessione 10 — Ricerca/filtri/riordino sezioni (F7)** | ✅ Fatto | Ricerca testo, filtro «Da preparare», ordinamento A–Z/Per data, riordino manuale con frecce (`moveItem` nello store) |
| **Sessione 10 — Export calendario .ics (F8)** | ✅ Fatto | `buildTripIcs` (core) + `exportTripIcs` (download web / condivisione nativa); pulsanti in Azioni viaggio e Piano |
| **Sessione 10 — Meteo e valigia adattiva (F9)** | ✅ Fatto | `GET /api/weather` (Open-Meteo, cache 3 h) + `WeatherCard` in Oggi/Piano; `weatherPackingExtras` propone ombrello/impermeabile/cappotto/crema solare |
| **Sessione 10 — AI: undo, badge, preferenze (F10)** | ✅ Fatto | Snapshot pre-AI e `undoAiOperations`; badge «✨ AI» sugli elementi toccati; preferenze stile/budget in Impostazioni applicate da `applyFoodPrefs` sul server |
| **Sessione 10 — OCR foto/screenshot (F11)** | ✅ Fatto | `server/src/ocr.ts` (tesseract.js it/en), `imageBase64` in `/api/import/booking`; pulsante foto nel form import |
| **Sessione 10 — Condivisione viaggio (F12)** | 🟡 Parziale | Riepilogo testuale condiviso con `shareTrip` (Share di sistema) + backup JSON; collaborazione/sync multi-dispositivo ancora da fare (serve backend) |
| **Sessione 10 — UI: tema scuro, home, skeleton, haptics, a11y, bottom sheet, responsive, onboarding, restyling (U1–U9)** | ✅ Fatto | Palette `lightColors`/`darkColors` + `ThemeProvider` (Sistema/Chiaro/Scuro); home con ricerca fissa, card «In corso» e griglia 2 colonne; `Skeleton`/`ProgressBar` animata/`LayoutAnimation`; `expo-haptics`; target ≥44 pt; `BottomSheet`; `Onboarding` + replay in Impostazioni |
| Allegati file (≤ 20 MB) e link | ✅ Fatto | File nativo in Documenti app / web in IndexedDB; link normalizzati |
| Backup completo JSON con allegati | ✅ Fatto | Export/import verificato con PDF in base64 |
| Viaggio demo "Parigi in 5 giorni" / "Paris in 5 days" | ✅ Fatto | Creato nella lingua attiva; non viene riscritto se già presente |
| UI bilingue IT/EN con selettore in Impostazioni | ✅ Fatto | Cambio immediato, persistente; date/template/titoli localizzati |
| Assistente demo (senza chiave) IT/EN | ✅ Fatto | Parser deterministico; comandi principali in entrambe le lingue |
| Assistente AI (provider compatibile OpenAI) | ✅ Fatto / ⚙️ da configurare | Tool loop testato con provider finto; manca solo una chiave reale in `server/.env` |
| Server AI con modalità demo automatica | ✅ Fatto | `/api/health`, `/api/ai/chat`; nessuna auth (solo LAN/locale) |
| Server: API gratuite geo, suggerimenti, import, meteo, OCR | ✅ Fatto (online dopo redeploy Sessione 10) | `/api/geo/search`, `/api/geo/route` (con `geometry`), `/api/suggest/food` (prefs stile/budget), `/api/suggest/stays`, `/api/weather`, `/api/import/booking` (PDF, link, testo, foto OCR); cache su disco `.data/cache`; test server 47/47 |
| Build web di produzione | ✅ Fatto | `npm run build:web` → `app/dist`; `npm run preview` |
| EAS: progetto, repo Git, `eas.json`, `expo-dev-client` | ✅ Fatto | `@zimogre/bussola` (`projectId` in `app.json`), profili `development`/`development-simulator`/`preview`/`production` |
| Build Android `development` (dev client) | ✅ Fatto | Build `752c92d9…` (27/12); APK 265,2 MB in `builds/bussola-development-752c92d9.apk`; richiede Metro sul PC |
| Build Android `preview` (v1, senza moduli Sessione 4) | ✅ Fatto | Build `45672de4…` (27/12); APK 99,5 MB con bundle incluso in `builds/bussola-preview-45672de4.apk` |
| **Web app / PWA online (Render Static Site, gratis)** | ✅ **Live (27/12/2026)** | **https://bussola-web.onrender.com** — servizio `bussola-web` (`srv-dcoou46c6qcc738trvng`, deploy `dep-dcoou4ec6qcc738ts0i0`), build `npm ci && npm run build:web`, `app/dist`, env `EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com`, rewrite `/* → /index.html` (`rdr-dcoov0rtqb8s738herpg`). Manifest + icone 180/192/512, service worker con precache (99 file, controller attivo), deep link 200, onboarding → demo → Oggi con meteo verificati in browser. Da iPhone: Safari → Condividi → «Aggiungi alla schermata Home» |
| **Build iOS nativa (EAS)** | ⏳ Bloccata (serve Apple Developer Program) | `eas build -p ios --profile preview` si ferma su «Failed to set up credentials» senza abbonamento Apple Developer (99 $/anno) + Apple ID/2FA + UDID; alternativa gratuita attuale: PWA `bussola-web` |
| **Server online gratuito (Render Free)** | ✅ **Live (27/12/2026)** | **https://bussola-server-e8av.onrender.com** — servizio `bussola-server-e8av` (`srv-dcomtvcipgvc7381kiog`), blueprint `bussola` (`exs-dcomttuk1f9s73c87db0`), repo GitHub pubblico https://github.com/simone-garzia/bussola, Francoforte, piano Free, modalità demo. Verificati health, ricerca luoghi, percorsi, Cibo (3 piatti + 12 locali OSM), Pernottamenti (8 strutture OSM), import, chat demo. Overpass con fallback su specchi (commit `8358516`). Da impostare in Impostazioni → URL server AI |
| **Build Android `preview` Sessione 10 + fix TripCard — APK da installare** | ✅ **Fatto** (27/12 21:25→21:42 UTC) | Build `ec531b6a-adc8-476a-ba7d-925b5e02d361` (commit `cf60b6a`): `builds/bussola-preview-ec531b6a.apk` (101,3 MB, bundle 3,58 MB, sha256 `4aa2646568628a51fd4300544e354c8e7e3ecf304687c4f8d34657c838597d2c`); Sessione 10 completa + `expo-haptics` + URL online preimpostato + **fix grafico TripCard** (barra valigia sotto le icone, a tutta larghezza; verificato su build web: nessuna sovrapposizione). Link EAS: https://expo.dev/artifacts/eas/r_tucOxbp8yJyhaqo3rHRSBJvQDFTg6ztou4erP3IJM.apk |
| **Build Android `preview` Sessione 10 (prima del fix TripCard)** | ✅ Fatto (superata) | Build `2cc27dd2-d3a6-4e22-833b-25a2dffc1889` (commit `83bb5de` + fix OCR `056fbf6`): `builds/bussola-preview-2cc27dd2.apk` (101,3 MB, sha256 `99e1058e5705bf8b028f72b2a3bef9dc8363e70558363dcd666495911c31927a`); sovrapposizione barra valigia/icone nella TripCard segnalata dall'utente su telefono, corretta in `cf60b6a` |
| **Build Android `preview` con notifiche/webview, SENZA fix suggerimenti** | ✅ Fatto (superata) | Build `ca5ff4af…` (27/12, ~22 min); `builds/bussola-preview-ca5ff4af.apk` (101,1 MB); contiene il vecchio loop dei suggerimenti: non usare più |
| **Build Android `preview` con fix suggerimenti (Sessione 6) — APK da installare** | ✅ Fatto | Build `cc927ca4-5924-42f5-9ae6-0ae2c92eb61b` (commit `02387e9`, 27/12 15:09→15:25, ~16 min) **FINISHED**: `builds/bussola-preview-cc927ca4.apk` (101,1 MB, bundle 3,18 MB, sha256 `d1228f696f4ac506d100bce5b7a137f80fae02f9e2abecbd49066a2ef00cdf6a`); stringhe del fix verificate nel bundle Hermes. Include moduli Sessione 4 + catalogo 209 voci + fix fail-fast/no-loop |
| Installazione/prova su Android fisico | ⏳ Da fare | Nessun telefono/emulatore in questo ambiente: l'APK preview va installato e provato dall'utente |
| Build iOS e prova su iPhone | ⏳ Bloccata | Serve Apple Developer Program attivo + Apple ID/2FA (login interattivo) e dispositivo registrato; `development-simulator` pronto per un eventuale Mac |
| Pubblicazione Play Store / App Store | ❌ Non iniziata | Servono account store, privacy policy, `production` + `eas submit` |
| Sincronizzazione cloud multi-dispositivo | ❌ Non iniziata | Backlog §8 |
| Notifiche locali pianificate (sync, permessi) | ✅ Fatto / ⏳ non provate su device | Pianificazione e permessi implementati e testati in build; consegna su telefono da verificare; sul web non supportate |
| Provider AI reale con chiave | ⏳ Da fare | Percorsi AI di chat, suggerimenti e import coperti con provider finto; la verifica E2E usa i fallback gratuiti |
| Test end-to-end automatici e CI | ❌ Non iniziati | Script CDP manuali in `%TEMP%\opencode\bussola-cdp-features.mjs` |

**Prossimo passo consigliato:** (1) **iPhone senza account Apple**: aprire **https://bussola-web.onrender.com** in Safari → Condividi → «Aggiungi alla schermata Home» (PWA gratuita, server online preimpostato, funziona offline per l'app shell; vedi README §2). (2) Android: installare l'APK **`builds/bussola-preview-ec531b6a.apk`** (Sessione 10 + fix grafico TripCard, 101,3 MB, server online già preimpostato): al primo avvio compare l'introduzione, poi provare Oggi, Piano, Mappa del giorno, Budget, Documenti, tema scuro, meteo, OCR foto. (2) In Impostazioni dell'app: eventualmente verificare l'URL server online e scegliere tema/preferenze suggerimenti. In parallelo: provider AI reale in `server/.env` (o su Render) e per iPhone Expo Go o Apple Developer Program.

---

## 2. Architettura in 30 secondi

```text
app/ (Expo SDK 58 + React Native 0.88 + expo-router, TypeScript, web/iOS/Android)
  ├─ src/app/        schermate (home, settings, trip/new, trip/[id]/{index,edit,item,sections,assistant,map,import})
  ├─ src/components/ UI riutilizzabile (Button, TextField, DateField, TripCard, ItemCard, TripForm, MapView, PlaceField, Suggestions, PackingSuggestions, …)
  └─ src/lib/        store locale, i18n + translations, ai, geo (client+cache), notifications, attachments, backup, settings, theme
packages/core/       @bussola/core: tipi, template IT/EN, date IT/EN, sanitize, operazioni, geo, promemoria, valigia, demo, locale
server/              @bussola/server: HTTP Node, tool loop AI, demo IT/EN, proxy geo (Nominatim/OSRM/Overpass/Wikivoyage), suggerimenti, import PDF, cache
scripts/             serve-web, postbuild-web, mock-provider, generate-icons, make-sample-pdf
docs/                PROJECT_STATE.md, I18N.md, screenshots/
```

- **Local-first**: lo stato è in `AsyncStorage` (`bussola.trips.v1`); niente backend dati. I servizi esterni (geocodifica, routing, POI, Wikivoyage) passano dal server Node e vengono messi in cache; l'app tiene una cache locale degli ultimi suggerimenti.
- **AI come operazioni**: il server esegue i tool su una copia del viaggio e restituisce `operations`; l'app le valida e le applica con `applyOperations(..., locale)`. Nessuna scrittura diretta lato server. Anche per suggerimenti e import l'AI è opzionale: senza chiave valgono Wikivoyage/OSM/euristiche.
- **Lingua**: `locale` (`it` | `en`) viaggia con le richieste; il server risponde e genera etichette/errori nella lingua scelta. Dettagli in `docs/I18N.md`.

Maggiori dettagli su architettura, scelte e flusso AI: `README.md` §3 e `AGENTS.md`.

---

## 3. Dati e chiavi di archiviazione

| Cosa | Chiave / posizione | Formato |
| --- | --- | --- |
| Viaggi (sezioni, elementi, allegati) | `bussola.trips.v1` (AsyncStorage/localStorage) | `{ version: 1, trips: Trip[] }` |
| Lingua UI | `bussola.settings.locale.v1` | `'it'` \| `'en'` (default `it`) |
| URL server AI | `bussola.settings.aiServerUrl.v1` | stringa; default `http://localhost:8787` (Android `http://10.0.2.2:8787`, override `EXPO_PUBLIC_AI_SERVER_URL`) |
| Cronologia chat per viaggio | `bussola.chat.v1.<tripId>` | `ChatMessage[]` (max 40 salvati, ultimi 20 inviati) |
| File allegati (nativo) | `<Documenti>/bussola-attachments/<attId>_<nome>` | file copiato |
| File allegati (web) | IndexedDB `bussola-files` → store `files`, chiave = `attId`; `uri = idb://<attId>` | Blob |
| Backup | file `bussola-backup-AAAAMMGG-HHMM.json` | `{ app:'bussola', version:1, exportedAt, trips, files: { [attId]: { name, mimeType, base64 } } }` |
| Cache locale suggerimenti | `bussola.suggestions.v2.food.<tripId>` e `...stays.<tripId>` | `{ key, data }` (ultimo risultato del server, usato anche offline) |
| Promemoria pianificati | `bussola.reminders.v1` | `{ [tripId:itemId]: { id, fingerprint } }` (id notifica locale + impronta per capire se è cambiata) |
| Cache server | `server/.data/cache/*.json` (ignorata da git) | voci con scadenza: geocodifica 30 g, percorsi/suggerimenti 7 g, POI OSM 24 h |

Note modello: `Trip` → `Section[]` (con `type`, `title`, `titleIsCustom`, `icon`) → `Item[]` (`title`, `done`, `fields`, `notes`, `attachments[]`, e opzionali `geo`, `reminder`, `catalogId`). `tickets` è il tipo interno di «Prenotazioni e visite». Dettagli in `packages/core/src/types.ts`.

---

## 4. Assistente AI — promemoria operativo

| Modalità | Attivazione | Risposta |
| --- | --- | --- |
| **demo** | `AI_API_KEY` assente (default) o `AI_MODE=demo` | Parser locale IT/EN: aggiungi in valigia/checklist, spunta, aggiungi a sezione, crea sezione, nota, riepilogo, “cosa manca?” |
| **ai** | `AI_API_KEY` presente o `AI_MODE=ai` | Provider compatibile OpenAI con function calling; tool: `add_section`, `add_item`, `add_checklist_items`, `update_item`, `delete_item`, `update_trip` |

Configurazione: `server/.env` (da `server/.env.example`). Variabili: `PORT` (8787), `HOST` (0.0.0.0), `AI_MODE`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_EXTRA_HEADERS`, `CORS_ORIGIN`.

- **Prova senza chiave della modalità AI:** `npm run mock-ai` (porta 9797) + server con `AI_BASE_URL=http://127.0.0.1:9797/v1`, `AI_API_KEY=mock`, `AI_MODEL=mock-gpt`. Il mock crea la sezione “Passeggiate”, aggiunge “Passeggiata a Belém” e spunta il primo elemento della valigia.
- **Limiti:** 20 messaggi storia, 6 giri tool, 40 chiamate/operazioni, corpo 512 KB, timeout 30 s.
- **Sicurezza:** chiave solo sul server; server senza autenticazione (non esporre a Internet senza proxy/auth); gli URI dei file locali non vengono inviati.
- **Comandi demo utili (IT):** «aggiungi in valigia passaporto, occhiali e crema solare», «segna il passaporto come fatto», «ho messo il power bank in valigia», «aggiungi cena al ristorante Da Mario alla sezione cibo», «aggiungi una nota: …», «crea sezione regali», «cosa manca?».
- **Comandi demo utili (EN):** “Add adapter and sunglasses to my packing list”, “Mark the power bank as packed”, “I've packed the power bank”, “Add dinner at Da Mario to the food section”, “Add a note: …”, “Create a gifts section”, “What's missing?”.

---

## 5. Verifiche

### Comandi

```bash
cd /d D:\bussola        # PowerShell: Set-Location D:\bussola
npm test                # 75 test: 32 core + 43 server
npm run typecheck       # core + server + app
npm run lint            # ESLint app
npm run build:web       # export web + postbuild (index.html)
npm run preview         # http://localhost:8080
npm run server          # http://localhost:8787 (demo senza .env)
```

### Test automatici (copertura)

- **`@bussola/core` (32):** date/intervalli/stati IT e EN; operazioni (merge campi, rimozione, sezioni, updateTrip, salti, parsing difensivo, etichette EN, normalizzazione titoli predefiniti); link sicuri; demo IT/EN; sanitize e migrazione `titleIsCustom`; localizzazione template; ordinamento; ricerca IT/EN; **geo** (distanza in linea d'aria, stime di percorrenza, formattazione distanze/durate, link Google/Apple Maps, base del viaggio, etichette compatte); **promemoria** (data/ora evento, default 09:00, trigger, offset preset/custom); **valigia** (catalogo di 209 voci in 10 sezioni, condizioni stagione/mare/montagna/trekking/neve, quantità per giorni, IT/EN, casi mare estivo, montagna invernale e trekking estivo); **migrazione «Biglietti» → «Prenotazioni e visite»** (titoli storici, rinomine custom); **riconoscimento server locale/online** (`isLocalServerUrl`); sanitize e operations di `geo`/`reminder`/`catalogId`.
- **`@bussola/server` (43):** demo IT/EN; tool loop AI con provider finto; prompt/snapshot EN; errori provider; HTTP; **geo** (ricerca Nominatim con cache/validazione/502 localizzato, routing OSRM con cache, fallback a stima, mezzi pubblici, coordinate errate); **suggerimenti** (estrazione Wikivoyage da elenchi, sottosezioni, prosa e template; Overpass con POI ordinati per distanza; fallback AI→Wikivoyage; cache/refresh; `priceLevel` e stelle OSM; AI finto; endpoint HTTP); **import prenotazione** (euristiche data/ora/codice/link/indirizzo, PDF con testo, PDF scansionato → 422, link pubblico vs privato, estrazione AI con sanitizzazione).

### Verifica manuale end-to-end (build web)

Eseguita su Chromium (viewport 1000×700) nella Sessione 1 e aggiornata nella Sessione 2:

- [x] Home vuota → “Guarda un esempio” → viaggio demo caricato e dettaglio aperto
- [x] Spunta in inventario, persistenza dopo reload
- [x] Nuovo elemento con categoria/quantità, “Salva e aggiungi un altro”, allegato PDF (IndexedDB) e link
- [x] Export backup → download JSON con PDF base64 → modifica/cancellazione dati → import → ripristino completo (incluso file in IndexedDB)
- [x] Nuovo viaggio dal form: nome, destinazione, calendario, emoji, colore, sezioni iniziali
- [x] Gestione sezioni: rinomina, creazione personalizzata con emoji, riordino, eliminazione
- [x] Assistente demo IT: aggiunta elementi, operazioni mostrate in chat, viaggio aggiornato, persistenza
- [x] Modalità AI con provider finto: stato “AI connessa · mock-gpt”, tool call multipli, operazioni applicate, markdown renderizzato
- [x] Passaggio a **English** in Impostazioni: UI, date, template, demo EN e messaggi AI in inglese, persistenza dopo reload (verificato con Chrome headless via CDP: nessun errore console; dettagli nel log)

### Verifica manuale end-to-end Sessione 4 (build web, Chrome headless via CDP, server reale in demo)

Tutto eseguito su `http://localhost:8080` con server su `http://localhost:8787` (chiamate reali a Nominatim, FOSSGIS routing, Overpass, Wikivoyage) — **0 errori console**:

- [x] Tab **Prenotazioni e visite**: card con chip distanza dalla base («~ 3,5 km · 46 min a piedi») e promemoria («1 giorno prima»), card «Importa biglietto»; scheda Louvre con «Promemoria» e «Luogo e mappa» (mappa Leaflet in iframe, «Indicazioni» a piedi/auto/mezzi, «Apri in Google Maps»)
- [x] **Mappa del viaggio**: 7 luoghi (base + elementi geolocalizzati), elenco con distanze e pulsanti indicazioni
- [x] **Cibo**: «Cosa mangiare» → 3 piatti da Wikivoyage (prosa) + 12 locali OSM attorno all'hotel (fascia prezzo, distanza centro/hotel, Mappa, Recensioni); filtri: costo € (3 di 12), centro ≤500 m (0 di 12: i locali sono attorno all'hotel), hotel ≤1 km (12 di 12), con valutazioni (0 + messaggio vuoto), azzeramento; aggiunta piatto e locale (elemento con coordinate) → «Aggiunto»
- [x] **Pernottamenti**: «Dove dormire» → 12 strutture OSM (es. Hôtel Victoria Châtelet, 3 stelle OSM, €€, 500 m dal centro / 3,0 km dall'hotel), «Nessuna zona consigliata» per Parigi senza AI; filtro € → 0 risultati; aggiunta struttura con coordinate e note stelle/fascia
- [x] **Inventario**: «Lista predefinita» → 51 suggerimenti invernali per Parigi, 8 categorie con conteggi, filtro Documenti, aggiunta singola (`catalogId: passport`) e «Aggiungi tutti» → 61 elementi totali e messaggio di completamento
- [x] **Import biglietto da testo**: form precompilato (titolo, luogo, tipo, indirizzo, 2027-02-14, 10:30, CASTELLO-77, link) → salvataggio con promemoria 1440 min
- [x] **Modifica prenotazione**: ricerca luogo «Castello Sforzesco Milano» → selezione risultato Nominatim → mappa e indicazioni; promemoria cambiato a «3 ore prima» → salvato `geo` (45.470301, 9.178091) e `reminder.minutesBefore = 180`
- [x] **Inglese** (locale forzato su localStorage): tab «Bookings & visits», «What to eat», filtri COST/FROM CENTRE/FROM HOTEL/REVIEWS, «With ratings», chip «1 day before»/«3 hours before», distanze «on foot», nessun testo italiano residuo
- [x] **Import PDF reale** via API con `samples/biglietto-esempio.pdf`: testo estratto da pdfjs, data 2027-01-16, titolo dal nome file (euristica)
- [x] Screenshot nuove in `docs/screenshots/`: `prenotazioni-visite.jpg`, `prenotazioni-visite-en.jpg`, `dettaglio-prenotazione.jpg`, `dettaglio-luogo-mappa.jpg`, `mappa-viaggio.jpg`, `suggerimenti-cibo.jpg`, `suggerimenti-cibo-aggiunti.jpg`, `suggerimenti-cibo-en.jpg`, `suggerimenti-pernottamenti.jpg`, `inventario-lista-predefinita.jpg`, `import-biglietto.jpg`

### Build EAS Android (Sessione 3, 27/12/2026)

- Progetto EAS **@zimogre/bussola** creato con `eas init --account zimogre`; `app.json` aggiornato (`owner`, `extra.eas.projectId = c783aafa-8d08-4bd4-8a29-50d05d6d18cb`); repo Git inizializzato e committato; `expo-dev-client` e `eas-cli` installati; `builds/` aggiunta a `.gitignore`.
- Build Android `development` (`752c92d9-5357-4984-abd9-8e6e3eba16c3`): **FINISHED**; APK 265,2 MB, 10 dex, nessun bundle JS (dev client) → `builds/bussola-development-752c92d9.apk`; sha256 `81378c4ea830b8403a4d63cf68bb6c02aa6d8db7f76f372289d26646d6b43c9e`.
- Build Android `preview` (`45672de4-b383-4387-9f9f-f6f01b182ff8`): **FINISHED**; APK 99,5 MB, 1 dex, `assets/index.android.bundle` incluso (autonomo) → `builds/bussola-preview-45672de4.apk`; sha256 `3a3d211445580bf0afabda59d7361d347f56c2b99cfddb816e649195e8d0a785`.
- Integrità ZIP di entrambi gli APK verificata con Python `zipfile.testzip()` (ok); versionName `1.0.0`, versionCode/buildNumber `1`.
- Dopo l'aggiunta di `expo-dev-client`: `npm test` 56/56 ✅, `npm run typecheck` ✅, `npm run lint` ✅.

### Non verificato in questo ambiente

- **iOS**: build non prodotta; `eas build -p ios --profile development --non-interactive` si ferma su "Failed to set up credentials" (servono Apple Developer Program attivo, Apple ID + 2FA e registrazione UDID, tutto interattivo). Su Windows non si compila localmente; resta pronto il profilo `development-simulator` per un eventuale Mac.
- **Android su dispositivo fisico/emulatore**: APK prodotti e verificati come pacchetti, ma non installati né provati (niente adb/emulatore in questo ambiente); la verifica funzionale resta la build web.
- **Notifiche locali su dispositivo**: pianificazione e permessi implementati, ma la consegna di una notifica non è stata osservata su un telefono/emulatore reale; sul web le notifiche locali non sono supportate.
- **AI reale** (OpenAI/OpenRouter/Groq/Ollama): flusso chat, suggerimenti e import coperti con provider finto; la verifica E2E ha usato i fallback gratuiti (Wikivoyage, Overpass, euristiche).
- **PDF scansionati**: l'import automatico richiede testo selezionabile; OCR non incluso (si allega il PDF e si compila a mano).

### Screenshot

`docs/screenshots/` — italiano: `home-vuota.jpg`, `home-viaggi.jpg`, `dettaglio-voli.jpg`, `inventario.jpg`, `calendario.jpg`, `assistente-benvenuto.jpg`, `assistente-ai.jpg`, `impostazioni.jpg`; inglese (Sessione 2): `home-vuota-en.jpg`, `home-viaggi-en.jpg`, `dettaglio-voli-en.jpg`, `inventario-en.jpg`, `assistente-benvenuto-en.jpg`, `assistente-demo-en.jpg`, `impostazioni-en.jpg`; Sessione 4: `prenotazioni-visite.jpg`, `prenotazioni-visite-en.jpg`, `dettaglio-prenotazione.jpg`, `dettaglio-luogo-mappa.jpg`, `mappa-viaggio.jpg`, `suggerimenti-cibo.jpg`, `suggerimenti-cibo-aggiunti.jpg`, `suggerimenti-cibo-en.jpg`, `suggerimenti-pernottamenti.jpg`, `inventario-lista-predefinita.jpg`, `import-biglietto.jpg`.

---

## 6. Decisioni prese (ADR brevi)

| Data | Decisione | Motivo |
| --- | --- | --- |
| 2026-12-26 | Expo/React Native + TypeScript, un codice per iOS/Android/web | Velocità di sviluppo, test nel browser, ecosistema maturo |
| 2026-12-26 | Local-first (AsyncStorage + filesystem/IndexedDB), niente account | Zero costi/backend per l'MVP, privacy, offline; modello pronto per sync futura |
| 2026-12-26 | Pacchetto `@bussola/core` condiviso app/server | Unica fonte di verità per modello, date, validazione, operazioni, demo |
| 2026-12-26 | AI come “operazioni” validate dall'app | Sicurezza, tracciabilità, aggiornamento immediato della UI, testabilità |
| 2026-12-26 | Server AI provider-agnostico con `/chat/completions` via `fetch` | Funziona con OpenAI, OpenRouter, Groq, Ollama… senza SDK |
| 2026-12-26 | Modalità demo deterministica integrata | App dimostrabile e utile senza chiave API |
| 2026-12-26 | Backup JSON autosufficiente (allegati in base64) | Ripristino completo su altro dispositivo con un solo file |
| 2026-12-26 | Calendario custom | Stesso comportamento su iOS/Android/web senza moduli nativi |
| 2026-12-26 | `web.output = "single"` + postbuild `index.html` | SPA con rotte dinamiche profonde; `+html.tsx` non si applica |
| 2026-12-26 | Progetto spostato su `D:\bussola` | Richiesta utente; `node_modules` reinstallato per i junction |
| 2026-12-26 | UI bilingue IT/EN con catalogo piatto tipizzato e `locale` verso il server | Cambio lingua immediato, stringhe centralizzate, AI e demo coerenti con la lingua |
| 2026-12-26 | Titoli standard canonici (IT) + `titleIsCustom` | Le sezioni standard seguono la lingua, le rinomine restano dell'utente; migrazione automatica dei dati legacy |
| 2026-12-26 | `AGENTS.md` + `docs/PROJECT_STATE.md` + `docs/I18N.md` | Rendere ogni nuova sessione immediatamente produttiva |
| 2026-12-27 | Repo Git inizializzato in `D:\bussola` (ramo `main`) | EAS Build compila dal commit Git; `builds/`, `node_modules/`, `dist/`, `.expo/` e segreti restano ignorati |
| 2026-12-27 | EAS Build cloud + `expo-dev-client` (`app/eas.json`) | Nessun Android SDK né Mac richiesto; profili `development`, `development-simulator`, `preview`, `production` |
| 2026-12-27 | `development` = dev client · `preview` = APK autonomo | La development carica il bundle da Metro sul PC; la preview include `index.android.bundle` e funziona senza PC né Expo Go |
| 2026-12-27 | Luoghi/mappa: Leaflet + tile OpenStreetMap in WebView/iframe; Nominatim, routing FOSSGIS/OSRM e Overpass dal server con cache | Nessuna API key né billing; stesso codice su iOS/Android/web; Google/Apple Maps solo con URL universali per le indicazioni |
| 2026-12-27 | «Biglietti» evolve in «Prenotazioni e visite» (tipo interno `tickets`) | I campi coincidevano; si evitano tab duplicati; migrazione automatica dei titoli storici e rinomine preservate |
| 2026-12-27 | Promemoria con `expo-notifications` locali (preset + personalizzato) | Zero costi/server, funzionano offline; sincronizzati con lo stato dei viaggi |
| 2026-12-27 | Lista valigia statica in `@bussola/core` (~70 voci) | Gratuita, offline, istantanea e testabile; suggerimenti per durata/stagione/destinazione |
| 2026-12-27 | Suggerimenti: AI opzionale → Wikivoyage/OSM; prezzi e valutazioni dichiarati come stime o stelle OSM | Nessuna fonte gratuita di prezzi/recensioni reali; l'app resta utile senza chiave e non inventa dati |
| 2026-12-27 | Import prenotazioni con `pdfjs-dist` + euristiche + AI opzionale | PDF testuali gratuiti; nessun OCR; link solo pubblici (blocco host privati) |
| 2026-12-27 | Filtri lato app sui suggerimenti (costo, distanza centro, distanza hotel, valutazioni) | Risposta immediata, nessuna chiamata extra, funziona anche sulla cache offline |

---

## 7. Log delle sessioni

### 2026-12-26 — Sessione 1: progettazione e MVP "Bussola"

- Creato monorepo (app Expo SDK 58/RN 0.88, core, server) partendo da zero.
- Implementate tutte le funzionalità MVP: viaggi, sezioni componibili, campi dinamici, inventario, allegati file/link, backup/import, demo, impostazioni, assistente demo + AI con tool loop.
- UI/UX completa in italiano (tema terracotta/crema, Fraunces + DM Sans, icone generate, screenshot).
- 47 test (19 core + 28 server), typecheck, lint, build web; verifica E2E manuale nel browser; README con architettura, avvio, configurazione AI, roadmap.
- Non verificato: build native e provider AI reale.

### 2026-12-26 — Sessione 2: spostamento su D:, UI inglese, documentazione per sessioni

- **Spostamento**: progetto spostato da `C:\Users\TEMP.DESKTOP-A0TJKKP.029\bussola` a `D:\bussola` (robocopy senza `node_modules/.expo/dist`, sorgente rimossa); `npm install` rifatto in `D:` per ricreare i junction dei workspace; build web ricostruita.
- **Internazionalizzazione IT/EN**:
  - core: `locale.ts`, template EN + `getTemplate`, `isDefaultSectionTitle`, `sectionDisplayTitle`, `fieldLabel/filedDef` localizzati, colori con nome EN, date/stati IT/EN, `sectionCountLabel`/`matchesQuery` localizzati, `titleIsCustom` + migrazione in `sanitizeSection`, demo IT/EN, etichette operazioni IT/EN in `applyOperations(..., locale)`.
  - server: `locale` nella richiesta chat; prompt di sistema IT/EN; `TripToolbox` localizzato; errori provider IT/EN; parser demo inglese (`runEnglishDemoAssistant`) con alias sezioni EN e gestione corretta di “Add X to the <name> section”.
  - app: catalogo `translations.ts` (IT + EN tipizzato), `I18nProvider`/`useI18n`/`translate`, persistenza `bussola.settings.locale.v1`; tradotte tutte le schermate e componenti; nuova card “Lingua dell'interfaccia” in Impostazioni; errori di `lib/` localizzati; chat e demo seguono la lingua; demo trip caricato nella lingua attiva.
  - test: 56 totali (23 core + 33 server), inclusi test IT/EN per date, template, operazioni, demo, prompt, errori.
- **Documentazione**: aggiunti `AGENTS.md`, `docs/PROJECT_STATE.md`, `docs/I18N.md`; aggiornato `README.md`.
- **Verifiche Sessione 2** (tutte eseguite in `D:\bussola`):
  - `npm test`: 56/56 ✅ (23 core + 33 server);
  - `npm run typecheck`: exit 0 ✅; `npm run lint`: exit 0 ✅; `npm run build:web`: exit 0 ✅ (`app/dist` con `index.html` rifinito: `lang="it"`, titolo, meta);
  - **verifica manuale UI in inglese** su build web servita da `npm run preview` (Chrome 159 headless via CDP, viewport 1000×850): cambio lingua da Impostazioni → testi e banner aggiornati subito, `bussola.settings.locale.v1 = en`; home vuota EN; caricamento demo → “Paris in 5 days”, data “16 Jan 2027”, stato “In 21 days”, nessun testo italiano residuo nella pagina; tab “Flights, Stays, Transport, Food, Tickets, Packing list, Notes, Manage”; assistente demo EN → suggerimento “Add adapter and sunglasses to my packing list” → risposta EN “Added to your packing list: “Adapter”, “Sunglasses”. In your suitcase: 2/12.”, operazioni EN, inventario “2 of 12 packed”; dopo reload lingua e dati persistono; **0 errori console**. Screenshot EN salvati in `docs/screenshots/` (`*-en.jpg`);
  - non rieseguita in questa sessione la verifica manuale IT completa della Sessione 1 (coperta dai test e dal typecheck); la verifica EN ha comunque esercitato anche il ritorno a schermate condivise IT/EN.
- **Nota ambiente**: dopo il riavvio del server di sessione la shell è risultata temporaneamente bloccata; i comandi in coda sono poi terminati correttamente (`typecheck`, `lint`, `build:web` exit 0). Il primo `expo export` su `D:` è stato molto più lento che su `C:` (cache Metro vuota + disco più lento); per questo `app/package.json` ora usa `expo export --platform web` senza `--clear` (cache riutilizzata; per una build pulita basta cancellare `app/.expo` o lanciare manualmente `npx expo export --platform web --clear`). Il 27/12 l'ambiente ha rieseguito automaticamente un vecchio job di build, cancellando temporaneamente `app/dist` (la preview ha risposto 500 per pochi minuti): la build è terminata con successo e la preview (`:8080`) e il server demo (`:8787`) sono di nuovo attivi. Se la preview dà 500, controlla che `app/dist/index.html` esista e ricostruisci con `npm run build:web`.

### 2026-12-27 — Sessione 3: build di sviluppo e APK autonomo Android con EAS

- **Obiettivo:** procedere con le build di sviluppo per iPhone/Android e consegnare una versione Android installabile senza dipendenze intermedie (Expo Go/Metro).
- **Setup EAS:** login via device flow (`eas login --device` + codice + `--match 95`) come `zimogre`; `eas init --account zimogre` → progetto `@zimogre/bussola`; repo Git inizializzato (`main`), primo commit `e95ad24`; `expo-dev-client ~58.0.23` e `eas-cli ^28.5.0` aggiunti; `app/eas.json` con i 4 profili; `.gitignore` esteso con `builds/`.
- **Build Android:** `development` (`752c92d9…`, FINISHED, APK 265,2 MB dev client) e `preview` (`45672de4…`, FINISHED, APK 99,5 MB autonomo con bundle JS incluso); entrambi scaricati in `builds/` (ignorata da git) con watcher automatici su `eas build:view` + `eas build:download`.
- **iOS:** tentativo non interattivo fallito su credenziali Apple (atteso); serve Apple Developer Program + login interattivo, oppure Expo Go per test gratuiti su iPhone.
- **Verifiche:** APK controllati come ZIP validi e per presencia/assenza del bundle (`zipfile.testzip`), sha256 registrati nel README §9; `npm test` 56/56, `typecheck`, `lint` ✅; non eseguita l'installazione su dispositivo fisico.
- **Documentazione:** aggiornati `README.md` (§4 struttura, §5 requisiti, §8 non verificato, §9 profili e comandi EAS, §10 limiti), `AGENTS.md` (§1 git/EAS, §2 comandi, nuove regole 22–27) e questo file.
- **Aperto / prossimo:** installare e provare `builds/bussola-preview-45672de4.apk` su Android reale; decidere su Apple Developer Program per iOS; provare un provider AI reale in `server/.env`; eventuale pubblicazione Play Store/App Store.

### 2026-12-27 — Sessione 4: luoghi e mappe, prenotazioni con promemoria e import, suggerimenti con filtri, valigia predefinita

- **Obiettivo:** rendere subito chiare distanze e indicazioni con mappa e link Google Maps nelle tab con senso; tab Prenotazioni/Visite con import biglietti (PDF/link/testo) e notifica il giorno prima o intervallo custom; inventario con lista predefinita selezionabile; cibo tipico e pernottamenti automatici; filtri sulle proposte (costo, distanza dal centro, distanza dall'hotel, valutazioni); tutto gratuito, semplice e aggiornato durante l'uso.
- **Ispirazione** (ricerca web su Wanderlog, TripIt, Sygic/Tripomatic e recensioni): mappa-first con distanze/tempi tra luoghi, import prenotazioni, liste preselezionate con filtri, valigia suggerita, uso offline. Implementate le parti compatibili con local-first e costo zero; rimandati timeline giorno per giorno, schermata «Oggi», budget/spese, collaborazione, OCR e inoltro email.
- **Core:** `types.ts` (`GeoPoint`, `ItemReminder`, `Item.geo/reminder/catalogId`, patch con `null`), `geo.ts` (haversine, stime di percorrenza, formattazione, URL Google/Apple Maps, `findTripBase`, `formatRouteEstimate`), `reminders.ts` (data/ora evento, trigger, offset preset/custom), `packing.ts` (~70 voci, condizioni stagione/mare/montagna, quantità per giorni), `templates.ts` («Prenotazioni e visite» / «Bookings & visits», campo `address`, `LEGACY_TITLES`), `sanitize.ts`/`operations.ts`/`trips.ts`, demo Parigi con coordinate e promemoria. Test core 23 → 31.
- **Server:** `cache.ts` (JSON con TTL, memoria + disco), `geo.ts` (Nominatim con throttle 1 req/s e cache 30 g; routing FOSSGIS/OSRM con cache 7 g e fallback a stima), `suggest.ts` (Wikivoyage elenchi/template/prosa, Overpass POI cibo e strutture con `priceLevel`/stelle OSM, AI opzionale, cache 7 g/24 h, refresh), `import.ts` (PDF via `pdfjs-dist`, link pubblici con blocco host privati, euristiche data/ora/codice/link/indirizzo, AI opzionale), `pdf.ts`, `llm.ts`, `http.ts` (nuovi endpoint, corpo 12 MB per l'import), `config.ts` (URL e User-Agent configurabili), `main.ts` (cache `.data/cache`). Test server 33 → 43.
- **App:** `lib/geo.ts` (client + cache locale), `lib/notifications.ts` (permessi, canale Android, sync con cancellazione/riprogrammazione), `store.tsx` (geo/reminder/catalogId + effetto sync promemoria), `MapView.tsx` (Leaflet+OSM in WebView/iframe), `PlaceField.tsx` (ricerca, mappa, indicazioni), `Suggestions.tsx` (Cibo e Pernottamenti con filtri costo/centro/hotel/valutazioni, aggiunta, «Aggiorna»), `PackingSuggestions.tsx`, `ItemCard` (chip distanza/promemoria), `item.tsx` (promemoria preset/custom, luogo), `trip/[id]/index.tsx` (mappa, import, schede), nuove schermate `map.tsx` e `import.tsx`, traduzioni IT/EN, `app.json` (`expo-notifications`, `expo-build-properties` cleartext LAN, `NSAllowsLocalNetworking`).
- **Dipendenze:** `expo-notifications ~58.1.12`, `react-native-webview 14.0.1`, `expo-build-properties ~58.0.12` (app); `pdfjs-dist` (server).
- **Verifiche:** `npm test` 74/74 ✅ (31 core + 43 server), `npm run typecheck` ✅, `npm run lint` ✅, `npm run build:web` ✅; test live API reali (Nominatim, FOSSGIS 3,06 km / 41 min a piedi, Wikivoyage prosa Parigi, Overpass 12 locali / 12 strutture, import PDF `samples/biglietto-esempio.pdf`); E2E CDP sulla build web in IT e EN con **0 errori console** (dettagli in §5). Screenshot nuovi in `docs/screenshots/`.
- **Problemi aperti / note:** la build `preview` in `builds/` (v1) non contiene i nuovi moduli nativi → nuova build EAS: i primi tentativi (`fd941920…`, `88a4626b…`, `20548f29…`, `0ed6ad07…` con il plugin `withMavenCache`, `94432d66…`) sono falliti in fase Gradle per **HTTP 429 di Maven Central** su tutti i moduli Expo (`repo.maven.apache.org`, rate limit infrastrutturale dei worker EAS, non un errore di codice/configurazione). Notifiche locali e mappa WebView da provare su dispositivo reale; senza AI le zone consigliate mancano per destinazioni con pagine-divisione (Parigi) e i piatti da prosa hanno titoli derivati dal testo; nessun prezzo/recensione reale gratuito (filtri su stime/stelle OSM + link Google Maps); OCR non incluso.

### 2026-12-27 — Sessione 5: catalogo valigia ampliato a 209 voci e nuovo tentativo di build preview

- **Catalogo valigia** (`packages/core/src/packing.ts`): da 69 a **209 voci** (+140) in **10 sezioni**; nuove categorie **Letto e riposo** (pigiama leggero/pesante, cuffia per dormire, tappi per le orecchie, ciabatte, calzini da letto, plaid, cuscino da viaggio, lampada da lettura, sacco lenzuola) e **Trekking e sport** (tuta, scarpe e calze sportive, scarpe/scarponi da trekking, calzettoni, calze merino, pantaloni trasformabili, magliette tecniche, base layer, pile, guscio impermeabile, bastoncini, zaino 30–40 L, copri-zaino, torcia frontale, sacca idrica, snack, sali minerali, cerotti per vesciche, mappa e bussola, sacco stagno, fischietto, coperta termica, guanti, scaldacollo, asciugamano in microfibra, occhialini, maschera e boccaglio); **Bagno e igiene** ampliata a 45 voci (spazzolino, dentifricio, filo interdentale, collutorio, sapone, bagnoschiuma, shampoo, balsamo, deodorante, spazzola, pettine, elastici, asciugacapelli, piastra, rasoio, schiuma da barba, dopobarba, detergente viso, struccante, dischetti, cotton fioc, creme viso/corpo/mani/piedi, anti-sfregamento, trucchi, profumo, specchietto, tagliaunghie, pinzetta, forbicine, lenti a contatto, occhiali, solari, doposole, burrocacao, repellente, igienizzante, salviette, fazzoletti, prodotti per il ciclo, detersivo da viaggio, carta igienica); **Vestiario** ampliato (camicie, polo, jeans, leggings, gonna, vestito, abito elegante, blazer, cardigan, gilet, antivento, poncho, infradito, scarpe da scoglio, cappellino, cintura, calze di lana, collant, maniche lunghe, scarpe eleganti); **Elettronica** (+cavi, multipresa USB, tablet, portatile, caricatore smartwatch, microSD, treppiede, ciabatta, pile, custodia impermeabile); **Documenti/Soldi/Salute/Bagaglio/Varie** ampliati (visto, foto tessera, contatti di emergenza, patente internazionale, carta di debito, marsupio antifurto, antidolorifici, cerotti, termometro, antistaminico, vitamine, collirio, ricette, sali reidratanti, bilancia e etichette bagaglio, borsone, sacchetti scarpe, organizer cavi, cordicella, tappo lavandino, beauty case, quaderno, frasario, carte da gioco, zip bag, nastro telato, kit cucito, cavatappi, posate pieghevoli, tazza termica, cuneo porta). Nuove condizioni `trekking` (parole chiave cammini/trekking/parchi) e `snow` (montagna in inverno o località sciistiche): lo sci è suggerito solo in stagione fredda. Riferimenti: checklist OutdoorGearLab, SmarterTravel, Eagle Creek, REI, MonkeyTravel, CleverHiker.
- **Verifiche**: `npm test` 74/74 ✅ (test valigia aggiornati: 209 voci, 10 sezioni, casi Santorini estate, Cortina inverno, Dolomiti trekking estivo), `npm run typecheck` ✅, `npm run lint` ✅, `npm run build:web` ✅. Suggerimenti: Parigi inverno 161 voci, Santorini estate 164, Dolomiti trekking 186.
- **Build preview Android**: tentativo `193f1a85…` (commit `11c6170`) fallito con lo stesso 429. **Diagnosi**: i moduli Expo sono pubblicati come AAR precompilati su Maven Central (`expo.modules.*`, `host.exp.exponent:expo.modules.*`), che il worker EAS non riesce a scaricare (429). **Fix**: opzione di autolinking Expo `"expo": {"autolinking": {"buildFromSource": [".*"]}}` in `app/package.json` (verificata con `expo-modules-autolinking resolve --platform android --json` → `configuration.buildFromSource: [".*"]`): i moduli vengono collegati come progetti Gradle locali e compilati dal sorgente, senza scaricare gli AAR da Maven Central. Build `ca5ff4af-4b55-4079-9a14-bdcf69d4edf1` (commit `23a03ac`): **FINISHED** in ~22 minuti (13:28 → 13:50 UTC). APK scaricato in `builds/bussola-preview-ca5ff4af.apk`: 101,1 MB, 1440 voci ZIP, `assets/index.android.bundle` 3,17 MB, 2 dex, 112 librerie native, `zipfile.testzip()` ok, sha256 `bd9f776c8214170a09cb306a8131babc83e16bffb36f889d81fc3416f3989790`; artifact EAS: `https://expo.dev/artifacts/eas/Vp-4hCkOXyh0E0Qt8QQUhgDgREWipe5tuPr2Wyi8mpc.apk`. Contiene i moduli Sessione 4 (expo-notifications, react-native-webview, cleartext LAN) e il catalogo valigia ampliato.
- **Uso sul telefono / troubleshooting**: l'APK `ca5ff4af` contiene `usesCleartextTraffic=true` (verificato nel manifest binario) e l'app raggiunge il server su `http://192.168.1.138:8787` (IP Wi-Fi del PC). Se compare «Non riesco a raggiungere il server AI» di solito il processo `npm run server` sul PC si è fermato (es. chiusura del terminale) o l'IP è cambiato: riavviarlo con `start-bussola-server.cmd` (stampa l'indirizzo corrente); verificare da browser del telefono `http://<IP-PC>:8787/api/health`. I suggerimenti già caricati restano visibili dalla cache locale anche se il server non risponde. Documentate in README §6.8 le opzioni (server sul PC in LAN, server pubblico HTTPS/tunnel, solo offline) e i relativi limiti (internet necessario per dati vivi, tile mappa e Google Maps). Dalla Sessione 6 l'APK di riferimento per il telefono è `builds/bussola-preview-cc927ca4.apk` (fix suggerimenti, preflight `/api/health`, messaggi con Riprova/Impostazioni).

### 2026-12-27 — Sessione 6: fix «Cosa mangiare» / «Dove dormire» bloccati sul telefono

- **Sintomo riportato dall'utente:** sul telefono (APK `preview` `ca5ff4af`) le proposte di Cibo e Pernottamenti girano all'infinito senza risultati; sul web funzionano.
- **Diagnosi (due cause sovrapposte):**
  1. **Rete**: l'app su Android usa di default `http://10.0.2.2:8787`, alias dell'emulatore che da un telefono fisico non è raggiungibile (serve l'IP LAN del PC in Impostazioni, stessa Wi-Fi, `npm run server` attivo e firewall aperto). Sul web `localhost:8787` punta al PC stesso, quindi funzionava.
  2. **Bug di codice (loop)**: in `Suggestions.tsx` (entrambe le card) l'effetto di caricamento dipendeva da `loadedKey !== requestKey && !loading`; in caso di errore `loadedKey` restava null e `loading` tornava `false`, quindi l'effetto rilanciava `load(false)` all'infinito (ogni tentativo bloccato fino al timeout di 60 s) → spinner continuo e nessun errore stabile. Su web il primo tentativo riusciva e il loop non si vedeva.
- **Fix:**
  - `app/src/components/Suggestions.tsx`: nuovo stato `attemptedKey` (un solo tentativo automatico per chiave, riuscito o fallito); dopo un errore la scheda resta sull'errore con pulsanti **Riprova** e **Impostazioni** (nessun retry automatico); riaprendo la scheda dopo un errore si ritenta una volta. Stesso trattamento per Cibo e Pernottamenti.
  - `app/src/lib/geo.ts`: preflight `GET /api/health` con timeout 6 s e cache 30 s per le richieste lunghe (suggerimenti, import), così un server irraggiungibile dà errore in pochi secondi invece di 60; messaggi dedicati `geo.serverUnreachable` (con URL e istruzioni Wi-Fi/IP/firewall) e `geo.serverTimeout`.
  - `app/src/lib/translations.ts`: nuove chiavi IT/EN `suggest.retry`, `suggest.openSettings`, `geo.serverUnreachable`, `geo.serverTimeout`, `settings.emulatorUrlWarning`.
  - `app/src/app/settings.tsx`: avviso (solo su Android fisico, `Device.isDevice`) se l'indirizzo del server è ancora `10.0.2.2`.
  - `README.md` (sezione suggerimenti + note build/telefono + verifiche), `AGENTS.md` (regola 37), questo documento.
- **Verifiche (in `D:\bussola`):** `npm test` 74/74 ✅ (31 core + 43 server), `npm run typecheck` ✅, `npm run lint` ✅, `npm run build:web` ✅. E2E Chrome headless via CDP su build web + server demo:
  - server irraggiungibile (`http://10.0.2.2:8787`): «Cosa mangiare» mostra l'errore in **6,2 s** con «Riprova» e «Impostazioni»; nei **9 s** successivi **0** nuove richieste API, spinner assente; «Riprova» fa **1** solo tentativo e poi torna in errore senza altri retry;
  - server raggiungibile (`http://localhost:8787`): risultati in **1,2 s** (48 locali, 6 piatti), «Dove dormire» 48 strutture; **0 errori console**.
- **Problemi aperti / note:** il fix è nel codice e nella build web; l'APK `ca5ff4af` contiene ancora il vecchio loop → **serve una nuova build `preview`** (commit + `npx eas-cli build -p android --profile preview`, ~22 min) prima di riprovare sul telefono. Sul telefono, anche con il fix, i suggerimenti richiedono il server sul PC raggiungibile via IP LAN (in Impostazioni non deve restare `10.0.2.2`/`localhost`). Non verificato su dispositivo fisico.

### 2026-12-27 — Sessione 7: verifica del setup «PC come server» e nuovo APK con il fix

- **Obiettivo:** assicurarsi che tutto funzioni con il PC accesso come server (telefono → PC via Wi-Fi) e preparare il passaggio al server online gratuito.
- **Build EAS `cc927ca4-5924-42f5-9ae6-0ae2c92eb61b`** (commit `02387e9`): **FINISHED** in ~16 min (15:09→15:25). APK scaricato con `eas build:download` e copiato in `builds/bussola-preview-cc927ca4.apk`: 101,1 MB, bundle `assets/index.android.bundle` 3,18 MB, sha256 `d1228f696f4ac506d100bce5b7a137f80fae02f9e2abecbd49066a2ef00cdf6a`. Verificate nel bundle Hermes (stringhe UTF-16) le stringhe del fix (`Stai usando l…`, `Non riesco a raggiungere il server Bussola…`, `emulatore`). Link EAS: https://expo.dev/projects/bussola/builds/cc927ca4-5924-42f5-9ae6-0ae2c92eb61b (artifact: https://expo.dev/artifacts/eas/dgyrVuX6w8J4nMmbeZtj7zy_XUF5Vd8-XhkoBHGT2YA.apk).
- **Server sul PC, accesso via LAN:**
  - Rete attuale: Wi-Fi `Wind3 HUB-B5ED5B 5`, categoria **Public**, IP del PC **192.168.1.138** (default route via 192.168.1.1); server in ascolto su `0.0.0.0:8787`.
  - Firewall: regole inbound esistenti «Node.js JavaScript Runtime» (TCP/UDP, qualsiasi porta, profilo **Public**) attive → consentono `node.exe` sulla rete attuale. Utente non amministratore: se la rete passasse a «Privata» serve una regola esplicita (comando in README §5).
  - `server/src/main.ts`: all'avvio stampa gli indirizzi LAN da usare sul telefono (prima `http://192.168.1.138:8787 (Wi-Fi)`), con Wi-Fi per primo. Aggiunto `start-bussola-server.cmd` (doppio clic su Windows, `chcp 65001`, avvia `npm run server` e tiene aperta la finestra).
  - Smoke test via **IP LAN** (non localhost): `/api/health` 42 ms; `/api/suggest/food` Parigi 7 ms (cache, 3 piatti + 12 locali); `/api/suggest/stays` Parigi 570 ms (12 strutture); destinazione nuova Lisbona: food 1,1 s (6 piatti, 12 locali), stays 1,1 s (12 strutture) → chiamate esterne Wikivoyage/Overpass funzionanti; `/api/geo/search` 2 ms; `/api/geo/route` 168 ms (5,6 km, 4.484 s, OSRM); `/api/ai/chat` demo 7 ms (operazione `updateItem`); `/api/import/booking` 3 ms (data/ora/codice estratti). Tutti 200.
  - `server/.env` assente → modalità demo; per l'AI vera serve solo `AI_API_KEY` (facoltativa).
- **Verifiche codice:** `npm run typecheck` ✅, `npm test` 74/74 ✅ (31 core + 43 server), `npm run lint` ✅.
- **Non verificabile qui:** collegamento reale telefono → PC (nessun device/emulatore in ambiente): da fare dall'utente con l'APK `cc927ca4` e l'indirizzo `http://192.168.1.138:8787`. Se il telefono non si collega: verificare stessa Wi-Fi (non dati mobili), `http://192.168.1.138:8787/api/health` dal browser del telefono, firewall, e che l'IP del PC non sia cambiato.
- **Prossimo passo:** server online gratuito (hosting Node con HTTPS); preparare Dockerfile/config di deploy e istruzioni per l'account dell'utente.

### 2026-12-27 — Sessione 8: preparazione del server online gratuito (Render Free)

- **Obiettivo:** dopo aver verificato il setup con il PC come server (Sessione 7), preparare tutto per spostare il server online su un hosting gratuito, così da usare l'app senza PC accesso.
- **Scelta hosting:** **Render** piano Free (nessuna carta, 750 h/mese, 512 MB RAM, 5 GB banda, URL HTTPS, deploy da GitHub con Blueprint; sonno dopo 15 min di inattività con risveglio in ~1 min). Alternative valutate e documentate in `docs/DEPLOY_ONLINE.md` (Railway, Fly.io, SnapDeploy, VPS Oracle always-free): al 27/12/2026 nessun PaaS gratuito senza carta è sempre accesso.
- **File di deploy aggiunti:** `Dockerfile` (Node 22-slim; installa solo i workspace `@bussola/server` + `@bussola/core` con `npm ci --workspace … --include=dev`, copia i sorgenti, avvia `node --import tsx server/src/main.ts`; healthcheck `/api/health`), `.dockerignore` (contesto ridotto), `render.yaml` (Blueprint: `bussola-server`, `runtime: docker`, `plan: free`, `region: frankfurt`, `healthCheckPath: /api/health`, `AI_MODE=auto`, `CORS_ORIGIN=*`), guida `docs/DEPLOY_ONLINE.md`.
- **Simulazione del Dockerfile** in cartella pulita (`%TEMP%\opencode\docker-sim`): `npm ci` selettivo → 11 pacchetti, 110,3 MB, `tsx` e `pdfjs-dist` presenti, `eas-cli` assente; server avviato con `PORT=8791 HOST=127.0.0.1 NODE_ENV=production` → `/api/health` 200, `POST /api/suggest/food` Verona 200 in 3,2 s (cache fredda, 6 piatti + 12 locali), `POST /api/ai/chat` demo 200. Docker non è installato in questo ambiente, quindi l'immagine non è stata costruita qui.
- **App, supporto server online:**
  - core: `isLocalServerUrl(url)` (`packages/core/src/serverUrl.ts` + test) riconosce localhost/127.x/10.0.2.2/reti private (10.x, 192.168.x, 172.16–31.x)/`.local` come locali e i domini HTTPS pubblici come online.
  - `app/src/lib/ai.ts`: `checkAiHealth` aspetta 65 s per un server online (8 s in LAN); `sendAiMessage` 90 s online (60 s in LAN); timeout online dedicato `ai.client.timeoutRemote`.
  - `app/src/lib/geo.ts`: preflight `/api/health` 75 s per server online (6 s in LAN), nuovo messaggio `geo.remoteUnreachable` (spiega la pausa dell'hosting gratuito e invita a «Riprova»), `geo.serverTimeout`.
  - `Suggestions.tsx`: in caricamento, se il server è online, mostra «Se il server online è in pausa, il primo caricamento può richiedere fino a un minuto» (`suggest.loadingRemote`). `settings.tsx`: messaggio `settings.checkingRemote` durante la verifica di un server online. Nuove chiavi IT/EN in `translations.ts`.
  - L'URL online si imposta in Impostazioni oppure si preimposta nella build con `EXPO_PUBLIC_AI_SERVER_URL`.
- **Verifiche:** `npm test` **75/75** ✅ (32 core + 43 server), `npm run typecheck` ✅, `npm run lint` ✅, `npm run build:web` ✅; regressione CDP sulla build web (server locale): errore server irraggiungibile in 6,2 s senza loop, «Riprova» un solo tentativo, risultati con server locale in 1,2 s (48 locali, 6 piatti), Pernottamenti 48 strutture, 0 errori console.
- **Non fatto (richiede l'utente):** il deploy effettivo su Render. Servono: repository GitHub dell'utente (push di `D:\bussola`, il repo locale non ha remote) e account Render (registrazione con GitHub, nessuna carta). Dopo il deploy: URL `https://bussola-server-xxxx.onrender.com` → Impostazioni dell'app; poi nuova build APK con `EXPO_PUBLIC_AI_SERVER_URL` per averlo preimpostato.
- **Prossimo passo:** l'utente crea repo GitHub + Blueprint Render seguendo `docs/DEPLOY_ONLINE.md` §3 e comunica l'URL del servizio; quindi collaudo del server online, collegamento dell'app e build APK finale con URL preimpostato.

### 2026-12-27 — Sessione 9: deploy del server online su Render (server fisso senza PC)

- **Obiettivo:** creare il server fisso online che non necessita del PC, come concordato dopo il test del server in LAN.
- **Account e repo:** login GitHub via device flow (`gh` 2.108.0 in `%TEMP%\opencode\tools`), repo **pubblico** creato e popolato: https://github.com/simone-garzia/bussola (account `simone-garzia`, branch `main`, nessun segreto: `.env`, APK e `node_modules` esclusi). Login Render via `render login` (Render CLI 2.46.1 in `%TEMP%\opencode\tools`; workspace `My Workspace` `tea-dcomthm8bjmc7399uiag`); i primi due codici device sono scaduti, il terzo è stato autorizzato.
- **Deploy:** `render blueprints create --repo https://github.com/simone-garzia/bussola --branch main --name bussola` (blueprint `exs-dcomttuk1f9s73c87db0`), `render blueprints approve`, deploy `dep-dcomu04ipgvc7381klkg` → **live** in ~1 min. Servizio `bussola-server-e8av` (`srv-dcomtvcipgvc7381kiog`), URL **https://bussola-server-e8av.onrender.com**, regione Francoforte, piano Free, `autoDeploy` attivo, modalità demo (nessuna `AI_API_KEY`).
- **Verifiche online:** `/api/health` 200; `/api/geo/search` Colosseo ok; `/api/geo/route` 2,06 km / 27 min a piedi; `/api/suggest/food` Parigi 3 piatti Wikivoyage + **12 locali OSM**; `/api/suggest/stays` Siena **8 strutture OSM**; `/api/import/booking` data/ora/codice; `/api/ai/chat` demo.
- **Problema e fix Overpass:** dal worker Render il primo endpoint Overpass non rispondeva (0 locali/strutture). Aggiunto in `server/src/suggest.ts` il fallback a catena su specchi pubblici (`overpass.private.coffee`, `overpass.openstreetmap.fr`, `maps.mail.ru`) con log degli errori — commit `8358516`, test server 43/43 — e impostata su Render `OVERPASS_URL=https://overpass.private.coffee/api/interpreter` (via Render API; il CLI non ha comando env). AutoDeploy non è partito da solo dopo il push: deploy manuale con `render deploys create srv-dcomtvcipgvc7381kiog --confirm` (`dep-dcon11ss728c739lb3a0`) → i POI OSM arrivano anche dal server online.
- **Documentazione:** aggiornati `README.md` §9, `docs/DEPLOY_ONLINE.md` (box con stato, URL, ID, verifiche, aggiornamenti) e questo file.
- **Prossimo passo:** in app **Impostazioni → URL server AI** = `https://bussola-server-e8av.onrender.com` → *Verifica connessione*. Con l'APK `cc927ca4` (precedente agli adattamenti online) il primo controllo può scadere in 6 s se Render è in pausa: riprovare dopo 30–60 s. Poi nuova build APK `preview` con `EXPO_PUBLIC_AI_SERVER_URL` preimpostato per avere l'URL già configurato.

### 2026-12-27 — Sessione 10: funzionalità e UI (tutte le proposte F1–F13 e U1–U9)

- **Obiettivo:** dopo la ricerca UX/UI, implementare tutte le proposte di miglioramento funzionale (F1–F13) e di interfaccia (U1–U9) concordate con l'utente («Implementa tutto»).
- **Core (`packages/core`):** nuovi moduli `timeline.ts` (eventi datati da tutte le sezioni: voli/arrivi, check-in/out, spostamenti, prenotazioni, flessibili; raggruppamento per giorno, prossimo evento, elenco date viaggio), `budget.ts` (preventivato dai campi costo vs spese, per categoria e persona, parsing importi, `formatMoney`), `calendar.ts` (export `.ics` con eventi fissi e promemoria), `weather.ts` (codici WMO IT/EN). Estesi: `Trip.travelers`, `Trip.expenses` + `sanitizeExpenses`, `Item.ai` (badge AI), `googleMapsRouteUrl` multi-tappa, `collectSmartReminders` (F6), `weatherPackingExtras` (F9), template Cibo/Personalizzata con Data/Ora facoltative. Test core: **43/43** (nuovo `tripfeatures.test.ts`).
- **Server (`server`):** `GET /api/weather` (Open-Meteo senza chiave, geocodifica + cache 3 h; `weather.ts`), `geometry` nel percorso OSRM (`/api/geo/route`), `prefs` stile/budget per Cibo (`applyFoodPrefs`), OCR foto/screenshot con `tesseract.js` (`ocr.ts`, `imageBase64` in `/api/import/booking`, body fino a 16 MB), `render.yaml` con `OVERPASS_URL`. Test server: **47/47** (nuovo `extras.test.ts`).
- **App — fondazione:** `lib/theme.ts` con palette chiara/scura dedicata (`lightColors`/`darkColors`/`Palette`, `typography(colors)`, `withAlpha`), `lib/themeContext.tsx` (`ThemeProvider`, `useTheme`, `useThemedStyles`, persistenza `bussola.settings.theme.v1`), `app.json` `userInterfaceStyle: automatic`; refactor di tutti i componenti/schermate a palette dinamica. Nuovi: `components/Skeleton.tsx`, `BottomSheet.tsx`, `QrCode.tsx` (qrcode-generator, offline), `EventCard.tsx`, `WeatherCard.tsx` (+`useWeather`), `Onboarding.tsx`, `lib/haptics.ts` (expo-haptics), `lib/motion.ts` (LayoutAnimation), `lib/useResponsive.ts`, `lib/export.ts` (ics + condivisione), `lib/tripInsights.ts` (`missingPrep`).
- **App — schermate nuove:** `trip/[id]/today.tsx` (F1), `trip/[id]/plan.tsx` (F2), `trip/[id]/budget.tsx` (F4, F13), `trip/[id]/documents.tsx` (F5 con QR), `trip/[id]/map.tsx` riscritta (F3: filtro giorno, pin numerati, polilinea reale, Google Maps multi-tappa).
- **App — schermate esistenti:** trip detail con azioni rapide (Oggi/Piano/Mappa/Budget/Documenti/Azioni), barra «Annulla AI», ricerca/filtri/ordinamento/riordino nella sezione, bottom sheet azioni (`.ics`, condivisione); Home riscritta (ricerca e filtri fissi, card «In corso» con prossimo impegno, griglia 2 colonne, skeleton, onboarding al primo avvio); TripCard con countdown/prossimo evento e «da sistemare»; TripForm con numero viaggiatori; Impostazioni con Aspetto (Sistema/Chiaro/Scuro), Preferenze suggerimenti, replay introduzione; Import con pulsante foto/screenshot (OCR); Assistente con barra Annulla AI e badge AI sugli elementi; PackingSuggestions con voci extra meteo; Suggerimenti con skeleton e preferenze; notifiche con promemoria intelligenti.
- **Stringhe:** ~230 nuove chiavi IT/EN in `translations.ts` (contratto TypeScript verificato da `tsc`).
- **Verifiche eseguite:** `npm run test` (core 43/43, server 47/47), `npm run typecheck` (core/server/app) OK, `npm run lint` 0 errori (30 warning unused-vars dal refactor tema), `npm run build:web` OK (export di tutte le nuove rotte today/plan/budget/documents). Non verificato su dispositivo reale né con test E2E automatici.
- **Rilascio e verifica online:** commit `83bb5de` (Sessione 10) + `056fbf6` (robustezza OCR: `errorHandler` del worker tesseract, validazione magic number delle immagini, test) + `46d6f7a` (rimosso `ita.traineddata`, ignorato in `.gitignore`). Deploy Render `dep-dconm1lckfvc7399lqs0` → **succeeded**. Verificati sul server online: `/api/health` 200; `GET /api/weather?destination=Roma&lang=it` 200 (giorni, temperature, precipitazioni); `GET /api/geo/route` 200 con `geometry`; `POST /api/suggest/food` con `prefs={foodStyle:'vegetarian',budget:'low'}` 200 (3 piatti + 3 locali); `POST /api/import/booking` con foto PNG valida → 200 (data 2027-01-16, ora 09:30, codice LOUVRE-123 in ~9 s); immagine corrotta → 422 `image_invalid` senza far cadere il server (prima il worker tesseract non gestito causava un crash del processo; risolto).
- **Limiti dichiarati:** F12 implementata come condivisione testuale del viaggio (Share di sistema) — la collaborazione/sync multi-dispositivo resta futura; OCR solo immagini (non PDF scansionati); il primo OCR dopo un riavvio può richiedere qualche secondo in più (download del modello linguistico).
- **Build APK Sessione 10:** aggiunto `EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com` al profilo `preview` di `app/eas.json` (commit `7068707`) e lanciata la build `2cc27dd2-d3a6-4e22-833b-25a2dffc1889` (27/12 20:57→21:13 UTC, ~16 min, nonostante l'avviso EAS di servizio degradato; `expo-haptics` incluso). APK scaricato in `builds/bussola-preview-2cc27dd2.apk` (101,3 MB, bundle 3,58 MB, sha256 `99e1058e5705bf8b028f72b2a3bef9dc8363e70558363dcd666495911c31927a`); controllo sul bundle: presenti URL online e stringhe nuove (`Budget e spese`, `Documenti del viaggio`, `Piano del viaggio`, `Preferenze suggerimenti`, `Cosa manca`). Link EAS: https://expo.dev/artifacts/eas/1T2sev0s-klYWjbUTrxn5YpvJIu1l4YCv-IvrkUSibk.apk.
- **Fix grafico TripCard (segnalato dall'utente su telefono con screenshot):** nella card del viaggio le icone delle sezioni e la barra della valigia erano sulla stessa riga e con 6+ sezioni si sovrapponevano. In `components/TripCard.tsx` le icone ora stanno su una riga dedicata con `flexWrap: 'wrap'` e la barra della valigia è sotto, a tutta larghezza (`flex: 1`), con «X/Y in valigia» a destra. Verificato sulla build web (bounding box: nessuna intersezione, barra 846 px su card 960 px desktop; screenshot ok), typecheck/lint OK. Commit `cf60b6a`.
- **Nuova build APK con il fix:** build `ec531b6a-adc8-476a-ba7d-925b5e02d361` (commit `cf60b6a`, 27/12 21:25→21:42 UTC, ~16 min) → `builds/bussola-preview-ec531b6a.apk` (101,3 MB, bundle 3,58 MB, sha256 `4aa2646568628a51fd4300544e354c8e7e3ecf304687c4f8d34657c838597d2c`), bundle verificato (URL online e stringhe presenti). Link EAS: https://expo.dev/artifacts/eas/r_tucOxbp8yJyhaqo3rHRSBJvQDFTg6ztou4erP3IJM.apk.
- **Prossimo passo:** installare `builds/bussola-preview-ec531b6a.apk` sul telefono (sostituisce `2cc27dd2`) e proseguire con il collaudo delle novità.

### 2026-12-27 — Sessione 11: web app/PWA gratuita per iPhone (alternativa alla build iOS nativa)

- **Obiettivo:** l'utente ha chiesto la build iOS; verificato che `eas build -p ios --profile preview` non può partire senza credenziali Apple («Failed to set up credentials»; serve Apple Developer Program 99 $/anno + Apple ID/2FA + UDID). Valutate le alternative gratuite, l'utente ha scelto la **web app installabile sulla schermata Home** (opzione 1).
- **PWA:** aggiunti `app/public/` con icone generate da `scripts/generate-web-icons.mjs` (`apple-touch-icon.png` 180, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` su sfondo brand) e `manifest.json` (standalone, portrait, IT). `scripts/postbuild-web.mjs` ora: imposta `viewport-fit=cover`, collega manifest/apple-touch-icon/icone, aggiunge `apple-mobile-web-app-*` e `theme-color`, genera `sw.js` con precache di tutti i file (99, cache `bussola-web-<hash>`, pulizia cache vecchie) e `404.html`; registra il service worker. `themeContext.tsx` aggiorna `meta theme-color` quando cambia il tema; sfondo scuro per `prefers-color-scheme: dark` dietro le aree sicure.
- **Hosting:** creato Render Static Site `bussola-web` (`srv-dcoou46c6qcc738trvng`) con `render services create` (repo pubblico, branch `main`, build `npm ci && npm run build:web`, publish `app/dist`, env `EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com`). Deploy `dep-dcoou4ec6qcc738ts0i0` → **live** in ~80 s su **https://bussola-web.onrender.com**. Aggiunta rewrite `/* → /index.html` via Render API (`PUT /services/{id}/routes`, regola `rdr-dcoov0rtqb8s738herpg`: prima `/trip/...` dava 404). `render.yaml` aggiornato con il servizio statico.
- **Verifiche online:** `/` 200 con manifest/icone/registrazione SW; `/manifest.json` 200 `application/json`; `/apple-touch-icon.png` 180×180, `/icon-192.png`, `/icon-512.png`, `/sw.js` 200; deep link `/trip/abc` → 200 app shell; in browser: onboarding (3 step) → «Prova il viaggio di esempio» → scheda viaggio con azioni rapide (Oggi/Piano/Mappa/Budget/Documenti/Azioni) → **Oggi** con sezione Meteo; service worker attivo e controller con 99 file in cache; nessun errore in console. Build locale `npm run build:web` OK.
- **Limiti:** la PWA non ha notifiche locali né haptics; allegati in IndexedDB; condivisione file via download/Web Share. La build iOS nativa resta possibile solo con Apple Developer Program.
- **Prossimo passo:** l'utente installa la PWA su iPhone (Safari → Condividi → Aggiungi alla schermata Home) e la prova; se in futuro vuole l'app nativa iOS serve un account Apple Developer.

<!-- TEMPLATE NUOVA SESSIONE
### AAAA-MM-GG — Sessione N: titolo breve

- Obiettivo:
- Cosa è stato fatto:
- File toccati principali:
- Verifiche eseguite (test/typecheck/lint/build/E2E):
- Problemi aperti / note per la sessione successiva:
-->

---

## 8. Backlog e roadmap

| Priorità | Elemento | Stato | Note |
| --- | --- | --- | --- |
| Alta | Provare un provider AI reale (OpenAI/OpenRouter/Groq/Ollama) | Da fare | Serve solo `server/.env`; verificare qualità tool calling e dei percorsi AI di suggerimenti/import |
| Alta | **Server online gratuito** (hosting Node + HTTPS) per usare l'app senza PC accesso | ✅ **Fatto (Sessione 9)** | Live su **https://bussola-server-e8av.onrender.com** (Render Free, Francoforte, repo https://github.com/simone-garzia/bussola, blueprint `exs-dcomttuk1f9s73c87db0`); fallback Overpass su specchi (commit `8358516`). Restano: impostare l'URL in Impostazioni e (opzionale) nuova APK con `EXPO_PUBLIC_AI_SERVER_URL` |
| Media | Build `preview` Android con il fix dei suggerimenti (Sessione 6) | ✅ Fatto | Build `cc927ca4…` (commit `02387e9`) scaricata in `builds/bussola-preview-cc927ca4.apk`, sha256 `d1228f69…`; contiene fix fail-fast/no-loop + avviso `10.0.2.2` |
| Alta | Installare e provare l'APK `builds/bussola-preview-cc927ca4.apk` su un Android reale | Da fare | Con PC come server: `start-bussola-server.cmd`, stessa Wi-Fi, Impostazioni → `http://192.168.1.138:8787` (o IP corrente) → Verifica connessione; provare suggerimenti Cibo/Pernottamenti, luogo+mappa+indicazioni, promemoria, import PDF/link, valigia, assistente |
| Alta | Build iOS nativa e prova su iPhone | Bloccata: serve Apple Developer Program | `eas build -p ios --profile preview` → «Failed to set up credentials»; servono abbonamento (99 $/anno) + Apple ID/2FA + UDID. Alternativa gratuita attiva: **PWA https://bussola-web.onrender.com** da aggiungere alla schermata Home; per test senza account c'è anche Expo Go (richiede PC) |
| Alta | Pubblicazione Play Store / App Store (profilo `production`) | Idea | AAB + `eas submit`/Play Console; privacy policy; server AI/geo HTTPS per gli utenti |
| Alta | Sincronizzazione cloud opzionale | Idea | Sync local-first con conflitti per `updatedAt`; serve backend/auth |
| Alta | Nuova build APK `preview` per Sessione 10 | ✅ **Fatto** | Build `ec531b6a…` → `builds/bussola-preview-ec531b6a.apk` (101,3 MB, sha256 `4aa26465…`) con URL online preimpostato e fix grafico TripCard; da installare e provare sul telefono |
| Media | Vista «durante il viaggio»: timeline giorno per giorno e schermata «Oggi» | ✅ Fatto (Sessione 10) | `today.tsx`, `plan.tsx`, home «In corso» |
| Media | Budget e spese di viaggio (totali, per categoria, divisione) | ✅ Fatto (Sessione 10) | `budget.tsx`, spese nello store, quote per persona |
| Media | Percorsi multi-tappa sulla mappa (polilinea reale OSRM) + export calendario `.ics` | ✅ Fatto (Sessione 10) | Mappa del giorno con polilinea e Google Maps multi-tappa; export `.ics` |
| Media | Promemoria estesi (voli, check-in, check-out, valigia) e azioni dalla notifica | ✅ Fatto (Sessione 10) / azioni da notifica idea | `collectSmartReminders` + notifiche automatiche; restano le azioni dalla notifica |
| Media | OCR foto/screenshot e inoltro email (stile TripIt) | ✅ OCR foto (Sessione 10) / PDF scansionati ed email idea | tesseract.js su `/api/import/booking` con `imageBase64`; OCR PDF ed email da fare |
| Media | Campi personalizzati anche nelle sezioni standard; template di viaggio riutilizzabili | Idea | Oggi solo sezioni custom e campi extra via AI |
| Media | Aggiungere altre lingue (es. ES/DE/FR) | Idea | Procedura in `docs/I18N.md` |
| Media | Test E2E automatici (Maestro/Detox/Playwright web) + CI | Idea | GitHub Actions: test, typecheck, lint, build web |
| Bassa | Riordino elementi drag & drop, vista cronologica/calendario | 🟡 Parziale (Sessione 10) | Frecce su/giù e ordinamento nella sezione; manca il drag & drop |
| Bassa | Condivisione viaggio (link/PDF/export leggibile) | 🟡 Parziale (Sessione 10) | Riepilogo testuale via Share + backup; mancano link web condiviso/PDF |
| Bassa | Tema scuro | ✅ Fatto (Sessione 10) | Palette dedicata + Sistema/Chiaro/Scuro |
| Bassa | Streaming delle risposte AI | Idea | SSE lato server + client |
| Bassa | Auth e rate limiting sul server AI | Da fare prima di esposizione pubblica | Vedi README §6.6 |
| Bassa | Pulizia dipendenze inutilizzate del template Expo | Idea | Vedi `AGENTS.md` §3.20 |
| Bassa | Screenshot da dispositivi reali nel README | Idea | Gli attuali sono da build web |
| Bassa | EAS Update (OTA) e canali preview/production | Idea | Oggi ogni modifica richiede una nuova build; aggiungere `expo-updates` + `channel` in `eas.json` |

---

## 9. Limiti noti e debito tecnico

- Nessuna sync tra dispositivi; backup manuale.
- Server AI senza autenticazione, pensato per locale/LAN.
- L'AI non crea/allega file e non imposta strutturalmente i campi data tramite UI (restano stringhe nei campi).
- Gli elementi non si riordinano manualmente; solo le sezioni.
- Backup grandi con molti allegati: base64 in memoria (~33% di overhead).
- Tema solo chiaro; contenuti utente e chat non vengono tradotti al cambio lingua (per design); il viaggio demo già caricato non viene rigenerato nella nuova lingua.
- Modalità demo: comandi riconosciuti con regex (non comprensione libera); qualche frase insolita può non essere interpretata.
- I messaggi di errore di `server/src/http.ts` (404, JSON non valido, corpo troppo grande) sono solo in italiano.
- `scripts/mock-provider.mjs` è uno strumento di test: va allineato se cambia il formato dello snapshot nel prompt.
- **Distribuzione mobile**: build Android `preview` autonoma più recente **`builds/bussola-preview-cc927ca4.apk`** (101,1 MB, commit `02387e9`: moduli Sessione 4 + catalogo 209 voci + **fix suggerimenti Sessione 6**), fuori dal Play Store (sideload) e senza aggiornamenti OTA; ogni modifica richiede una nuova build (con `buildFromSource: [".*"]` ~16–22 min). La build `development` (APK 265,2 MB) richiede Metro acceso sul PC. Build precedenti: `ca5ff4af` (senza fix loop), `45672de4` (senza moduli Sessione 4).
- **Filtri e dati disponibili**: costo = fascia stimata (categoria OSM o AI); «Con valutazioni» = stelle OSM (strutture) o valutazioni AI: per i ristoranti OSM può dare 0 risultati. Nessuna recensione testuale né prezzo reale in tempo reale; le recensioni complete si aprono su Google Maps.
- **Suggerimenti senza AI**: Wikivoyage + OSM. Per destinazioni con pagine-divisione (Parigi IT) le zone consigliate possono mancare; i piatti da prosa hanno titoli derivati dal testo. Con chiave AI i testi sono più curati (percorso AI coperto solo da test con provider finto).
- **Notifiche locali**: solo iOS/Android (web: nessun avviso), usano data/ora e fuso del dispositivo; consegna non ancora osservata su un dispositivo reale. Promemoria solo per «Prenotazioni e visite».
- **Funzioni online**: ricerca luoghi, percorsi, suggerimenti e import richiedono il server Bussola raggiungibile (in LAN con il PC accesso oppure online su Render Free, vedi `docs/DEPLOY_ONLINE.md`); offline restano cache locale e link Google Maps. La mappa Leaflet richiede internet per le tile OSM. Su Render Free il servizio va in pausa dopo 15 minuti senza traffico e il primo risveglio può richiedere fino a ~1 minuto (l'app mostra un messaggio di attesa e aspetta fino a 75 s); il disco è effimero, quindi la cache server si perde a ogni risveglio/deploy.
- **Import prenotazioni**: niente OCR (PDF scansionati da compilare a mano), link solo pubblici, estrazione AI non verificata con chiave reale; l'AI non crea da sola elementi nel viaggio.
- **Server**: nuove chiamate esterne (Nominatim/Overpass/OSRM/Wikivoyage) con cache su disco e limiti di fair use; per uso pubblico su larga scala servono self-hosting o provider free tier.
- **iOS**: nessuna build finché non c'è un account Apple Developer Program; i comandi EAS non interattivi non possono completare login Apple/2FA/registrazione dispositivo. Su Windows non è possibile compilare localmente.
- **Test su dispositivo**: gli APK non sono ancora stati installati né provati su telefoni reali; i test automatici/manuali restano sulla build web.
- **Server AI sul telefono**: l'assistente (demo o AI), i suggerimenti Cibo/Pernottamenti, la ricerca luoghi, i percorsi e l'import richiedono il server Bussola raggiungibile; `localhost:8787` e `10.0.2.2:8787` (default Android per l'emulatore) non funzionano da un telefono fisico: serve l'IP LAN del PC (stessa Wi-Fi) in Impostazioni → `http://<IP-del-PC>:8787`, con `npm run server` attivo e porta 8787 consentita nel firewall, oppure un server pubblico HTTPS. Senza server il resto dell'app funziona; la chat mostra "server non raggiungibile". Dalla Sessione 6 le schede dei suggerimenti, se il server non risponde, mostrano l'errore in ~6 s con «Riprova»/«Impostazioni» e non riprovano all'infinito (nell'APK `ca5ff4af` il fix non è incluso: serve una nuova build).
- **EAS build cloud**: richiede account Expo (`@zimogre/bussola`) e connessione; `eas build:download` salva nella cache temporanea di EAS CLI, poi l'APK va copiato in `builds/`.

---

## 10. Come aggiornare questo documento

1. **A inizio sessione:** leggi `AGENTS.md` e questo file; controlla “Prossimo passo consigliato” e il backlog.
2. **A fine sessione:**
   - aggiorna “Ultimo aggiornamento”, “Stato in una schermata” e la tabella aree;
   - aggiungi una voce in “Log delle sessioni” (obiettivo, cosa fatto, verifiche, problemi aperti);
   - sposta/aggiorna le voci in “Backlog e roadmap” e in “Limiti noti”;
   - aggiorna i conteggi dei test qui, in `AGENTS.md` §2 e nel `README.md` §8 se aggiunti/rimossi test;
   - aggiorna gli screenshot in `docs/screenshots/` se la UI è cambiata.
3. Mantieni `AGENTS.md` stabile (solo regole operative); lo stato e la cronologia vivono qui.
