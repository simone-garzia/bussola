# Stato del progetto Bussola

> **Documento vivo — punto di partenza di ogni sessione.** Leggilo dopo `AGENTS.md`.
> A fine sessione aggiorna: data, snapshot, verifiche, log sessioni, backlog.
>
> **Ultimo aggiornamento:** 2026-12-26 · **Versione:** 1.0.0 (MVP + UI bilingue IT/EN) · **Percorso:** `D:\bussola`

---

## 1. Stato in una schermata

**Fase attuale:** MVP completo e funzionante, verificato end-to-end sulla build web. UI e assistente disponibili in **italiano e inglese**. Documentazione per utenti (`README.md`), agenti (`AGENTS.md`), i18n (`docs/I18N.md`) e stato (`questo file`) presenti.

| Area | Stato | Note |
| --- | --- | --- |
| Viaggi (CRUD, date, copertina, ricerca, filtri, stati) | ✅ Fatto | Calendario custom, stato automatico, ordinamento |
| Sezioni componibili (7 standard + personalizzate) | ✅ Fatto | Aggiungi / rinomina / riordina / elimina; max 20 |
| Inventario con checklist e avanzamento | ✅ Fatto | Spunta dalla lista, salvataggio rapido |
| Allegati file (≤ 20 MB) e link | ✅ Fatto | File nativo in Documenti app / web in IndexedDB; link normalizzati |
| Backup completo JSON con allegati | ✅ Fatto | Export/import verificato con PDF in base64 |
| Viaggio demo "Parigi in 5 giorni" / "Paris in 5 days" | ✅ Fatto | Creato nella lingua attiva; non viene riscritto se già presente |
| UI bilingue IT/EN con selettore in Impostazioni | ✅ Fatto | Cambio immediato, persistente; date/template/titoli localizzati |
| Assistente demo (senza chiave) IT/EN | ✅ Fatto | Parser deterministico; comandi principali in entrambe le lingue |
| Assistente AI (provider compatibile OpenAI) | ✅ Fatto / ⚙️ da configurare | Tool loop testato con provider finto; manca solo una chiave reale in `server/.env` |
| Server AI con modalità demo automatica | ✅ Fatto | `/api/health`, `/api/ai/chat`; nessuna auth (solo LAN/locale) |
| Build web di produzione | ✅ Fatto | `npm run build:web` → `app/dist`; `npm run preview` |
| Build native iOS/Android su dispositivo | ⏳ Non verificato | Richiede EAS o macOS/Android SDK; librerie compatibili con Expo Go |
| Sincronizzazione cloud multi-dispositivo | ❌ Non iniziata | Backlog §8 |
| Notifiche / promemoria | ❌ Non iniziate | Backlog §8 |
| Test end-to-end automatici e CI | ❌ Non iniziati | Backlog §8 |

**Prossimo passo consigliato:** configurare una chiave reale (o Ollama) in `server/.env` per provare l'AI vera, poi creare una build di sviluppo con EAS e provarla su iOS/Android reali.

---

## 2. Architettura in 30 secondi

```text
app/ (Expo SDK 58 + React Native 0.88 + expo-router, TypeScript, web/iOS/Android)
  ├─ src/app/        schermate (home, settings, trip/new, trip/[id]/{index,edit,item,sections,assistant})
  ├─ src/components/ UI riutilizzabile (Button, TextField, DateField, TripCard, ItemCard, TripForm, …)
  └─ src/lib/        store locale, i18n + translations, ai client, attachments, backup, settings, theme
packages/core/       @bussola/core: tipi, template IT/EN, date IT/EN, sanitize, operazioni, demo, locale
server/              @bussola/server: HTTP Node, validazione, tool loop AI, prompt IT/EN, demo parser IT/EN
scripts/             serve-web, postbuild-web, mock-provider, generate-icons, make-sample-pdf
docs/                PROJECT_STATE.md, I18N.md, screenshots/
```

- **Local-first**: lo stato è in `AsyncStorage` (`bussola.trips.v1`); niente backend dati.
- **AI come operazioni**: il server esegue i tool su una copia del viaggio e restituisce `operations`; l'app le valida e le applica con `applyOperations(..., locale)`. Nessuna scrittura diretta lato server.
- **Lingua**: `locale` (`it` | `en`) viaggia con la richiesta AI; il server risponde e genera etichette/errori nella lingua scelta. Dettagli in `docs/I18N.md`.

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

Note modello: `Trip` → `Section[]` (con `type`, `title`, `titleIsCustom`, `icon`) → `Item[]` (`title`, `done`, `fields`, `notes`, `attachments[]`). Dettagli in `packages/core/src/types.ts`.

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
npm test                # 56 test: 23 core + 33 server
npm run typecheck       # core + server + app
npm run lint            # ESLint app
npm run build:web       # export web + postbuild (index.html)
npm run preview         # http://localhost:8080
npm run server          # http://localhost:8787 (demo senza .env)
```

### Test automatici (copertura)

- **`@bussola/core` (23):** date/intervalli/stati IT e EN; operazioni (merge campi, rimozione, sezioni, updateTrip, salti, parsing difensivo, etichette EN, normalizzazione titoli predefiniti); link sicuri; demo IT/EN; sanitize e migrazione `titleIsCustom`; localizzazione template; ordinamento; ricerca IT/EN.
- **`@bussola/server` (33):** demo IT (tutti i comandi, accenti, errori) e demo EN (riepilogo, checklist, spunta, sezioni, note, fallback, viaggio IT risposto in EN); tool loop AI (multi-giro, recupero errori, limiti, argomenti malformati); prompt/snapshot EN; `add_section` EN; errori provider IT/EN; HTTP (health, CORS, chat demo/AI, validazione, 404, 413, mappatura errori).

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

### Non verificato in questo ambiente

- Build native iOS/Android e prova su dispositivi fisici (mancano macOS/Xcode e Android SDK). Le librerie native usate sono tutte in Expo Go; la prima build vera va fatta con EAS o strumenti locali.
- Provider AI reale (OpenAI/OpenRouter/Groq/Ollama): il flusso è testato con provider finto e test HTTP; manca una chiamata con chiave reale.

### Screenshot

`docs/screenshots/` — italiano: `home-vuota.jpg`, `home-viaggi.jpg`, `dettaglio-voli.jpg`, `inventario.jpg`, `calendario.jpg`, `assistente-benvenuto.jpg`, `assistente-ai.jpg`, `impostazioni.jpg`; inglese (Sessione 2): `home-vuota-en.jpg`, `home-viaggi-en.jpg`, `dettaglio-voli-en.jpg`, `inventario-en.jpg`, `assistente-benvenuto-en.jpg`, `assistente-demo-en.jpg`, `impostazioni-en.jpg`.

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
- **Nota ambiente**: dopo il riavvio del server di sessione la shell è risultata temporaneamente bloccata; i comandi in coda sono poi terminati correttamente (`typecheck`, `lint`, `build:web` exit 0). Il primo `expo export` su `D:` è stato molto più lento che su `C:` (cache Metro vuota + disco più lento): i successivi export senza `--clear` sono più rapidi.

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
| Alta | Provare un provider AI reale (OpenAI/OpenRouter/Groq/Ollama) | Da fare | Serve solo `server/.env`; verificare qualità tool calling |
| Alta | Build native EAS + prova su iOS/Android reali | Da fare | `eas init`, build preview; controllare DocumentPicker, condivisione, filesystem, safe area |
| Alta | Sincronizzazione cloud opzionale | Idea | Sync local-first con conflitti per `updatedAt`; serve backend/auth |
| Media | Import intelligente documenti (PDF/email → elementi) + OCR foto | Idea | AI estrae volo/hotel/biglietti e propone operazioni |
| Media | Promemoria e notifiche locali (check-in, partenza, check-out, valigia) | Idea | `expo-notifications` |
| Media | Campi personalizzati anche nelle sezioni standard; template di viaggio riutilizzabili | Idea | Oggi solo sezioni custom e campi extra via AI |
| Media | Aggiungere altre lingue (es. ES/DE/FR) | Idea | Procedura in `docs/I18N.md` |
| Media | Test E2E automatici (Maestro/Detox/Playwright web) + CI | Idea | GitHub Actions: test, typecheck, lint, build web |
| Bassa | Riordino elementi drag & drop, vista cronologica/calendario, mappa luoghi | Idea | |
| Bassa | Condivisione viaggio (link/PDF/export leggibile) | Idea | |
| Bassa | Tema scuro | Idea | Richiede palette dedicata in `theme.ts` e testi/colori di stato |
| Bassa | Streaming delle risposte AI | Idea | SSE lato server + client |
| Bassa | Auth e rate limiting sul server AI | Da fare prima di esposizione pubblica | Vedi README §6.6 |
| Bassa | Pulizia dipendenze inutilizzate del template Expo | Idea | Vedi `AGENTS.md` §3.20 |
| Bassa | Screenshot da dispositivi reali nel README | Idea | Gli attuali sono da build web |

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
