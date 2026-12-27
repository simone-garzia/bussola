# AGENTS.md — Guida operativa per lavorare su Bussola

> **Leggi questo file all'inizio di ogni sessione**, poi `docs/PROJECT_STATE.md` per lo stato aggiornato e la roadmap.
> A fine sessione aggiorna `docs/PROJECT_STATE.md` (stato, log sessioni, test). Questo file contiene invece regole stabili: modificalo solo se cambia il modo di lavorare.

## 1. Dove siamo

- **Percorso del progetto: `D:\bussola`** (spostato da `C:\Users\TEMP.DESKTOP-A0TJKKP.029\bussola` il 26/12/2026). Se il progetto viene spostato di nuovo, aggiorna questo percorso e quello in `docs/PROJECT_STATE.md`.
- Progetto **npm workspaces**: `app` (Expo / React Native), `server` (Node), `packages/core` (logica condivisa). Nessun backend dati: l'app è **local-first**.
- Lingue UI supportate: **italiano (predefinito) e inglese**, con selettore in Impostazioni.
- **Git + EAS**: il repository Git è stato inizializzato il 27/12/2026 (EAS Build lo richiede). Progetto EAS collegato: **@zimogre/bussola** (`extra.eas.projectId` in `app/app.json`), `expo-dev-client` installato, `eas-cli` tra le devDependency della root, profili in `app/eas.json`. Gli APK scaricati stanno in `builds/` (ignorata da git). APK `preview` autonomo più recente: `builds/bussola-preview-ca5ff4af.apk` (27/12/2026, include i moduli Sessione 4 e il catalogo valigia da 209 voci).
- **Funzioni dalla Sessione 4**: luoghi geolocalizzati + mappa Leaflet + distanze/link Google Maps; tab «Prenotazioni e visite» (tipo interno `tickets`) con promemoria locali (`expo-notifications`) e import biglietti (PDF/link/testo); suggerimenti automatici con filtri in Cibo e Pernottamenti (Wikivoyage/Overpass/AI); lista valigia predefinita. Moduli nativi aggiunti: `expo-notifications`, `react-native-webview`, `expo-build-properties` → **serve una nuova build EAS** per vederli sul telefono.

## 2. Comandi essenziali (dalla root `D:\bussola`)

| Comando | Cosa fa |
| --- | --- |
| `npm install` | Installa le dipendenze e ricrea i junction dei workspace (necessario dopo uno spostamento o cancellazione di `node_modules`) |
| `npm test` | 75 test: 32 `@bussola/core` + 43 `@bussola/server` (node:test + tsx) |
| `npm run typecheck` | `tsc --noEmit` su core, server e app |
| `npm run lint` | ESLint dell'app (config Expo, `app/eslint.config.js`) |
| `npm run server` | Avvia il server AI (porta 8787), stampa anche gli indirizzi LAN per il telefono; su Windows c'è `start-bussola-server.cmd` (doppio clic) |
| `npm run web` | Expo dev server web su `http://localhost:8081` |
| `npm run app` | Expo Dev Server (QR per Expo Go) |
| `npm run build:web` | Export web statico in `app/dist` + rifinitura `index.html` |
| `npm run preview` | Serve `app/dist` su `http://localhost:8080` (SPA fallback) |
| `npm run mock-ai` | Provider OpenAI finto su `http://127.0.0.1:9797/v1` per provare la modalità AI senza chiave |
| `npx eas build -p android --profile development` (in `app/`) | Build cloud EAS: APK development client (richiede Metro acceso per funzionare) |
| `npx eas build -p android --profile preview` (in `app/`) | Build cloud EAS: APK autonomo con bundle incluso |
| `npx eas build -p ios --profile development` (in `app/`) | Build cloud EAS iOS: richiede Apple Developer Program e login Apple interattivo |
| `npx eas build:list --platform android --limit 5 --non-interactive` | Stato delle build EAS |
| `npx eas build:download --build-id <id>` (in `app/`) | Scarica l'artefatto; copialo poi in `builds/` |
| `node scripts/generate-icons.mjs` | Rigenera le icone PNG (sharp) |
| `node scripts/make-sample-pdf.mjs` | Rigenera `samples/biglietto-esempio.pdf` |

**Windows/PowerShell:** se `npm` è bloccato dalla execution policy, usa `cmd /c "npm ..."`. Da PowerShell imposta le variabili con `$env:NOME='valore'` prima del comando (`node --env-file-if-exists=.env` non sovrascrive quelle già presenti).

Porte usate: app dev `8081`, web preview `8080`, server AI `8787`, mock provider `9797`.

## 3. Regole d'oro (invarianti da non rompere)

### Architettura e dati

1. **Local-first**: i dati utente stanno solo sul dispositivo (AsyncStorage/localStorage, file in `<Documenti>/bussola-attachments` o Blob in IndexedDB `bussola-files`). Non introdurre un database remoto senza aver aggiornato backup, privacy e README.
2. **`@bussola/core` è l'unica fonte di verità** per modello dati, template, date, validazione (`sanitize*`, `parseOperations`, `applyOperations`), demo. App e server importano da lì: non duplicare logica.
3. **`node_modules/@bussola/core` è un junction di Windows con path assoluto**: dopo aver spostato/copiato il progetto, cancella `node_modules` e riesegui `npm install`.
4. **Allegati**: gli URI dei file locali non devono mai uscire dal dispositivo (in `app/src/lib/ai.ts`, `tripForAi` li sostituisce con `file-locale`). Cancellare un file ha effetti permanenti: nel form elemento i file rimossi si eliminano solo al salvataggio/eliminazione effettiva (`removedFilesRef`).
5. **Backup**: formato versionato `{ app: 'bussola', version: 1, exportedAt, trips, files: { [attId]: { name, mimeType, base64 } } }`. Se cambi il modello dati in modo incompatibile, aggiungi una migrazione in `sanitizeTrips`/`sanitizeTrip` o incrementa la versione con compatibilità.

### Sezioni e lingua

6. **Titoli delle sezioni standard**: nel modello sono salvati in forma canonica italiana (`Voli`, `Cibo`, …) con `titleIsCustom: false`; le sezioni rinominate o personalizzate hanno `titleIsCustom: true` e il titolo dell'utente. **In UI usa sempre `sectionDisplayTitle(section, locale)`** e `getTemplate(type, locale)` — mai `section.title` o `SECTION_TEMPLATES` direttamente per testi visibili. Per creare/rinominare usa `createSection` (core) e `renameSection` (store) che gestiscono il flag.
7. **Nessuna stringa UI hardcoded**: tutti i testi visibili stanno in `app/src/lib/translations.ts` (`it` è la lingua di riferimento; `en: Record<TranslationKey, string>` obbliga TypeScript a segnalare chiavi mancanti). Nei componenti: `const { t, locale } = useI18n()`. Nelle funzioni di `app/src/lib/*`: passa `locale` e usa `translate(locale, chiave, params)`.
8. **Nomi/date localizzati** passando `locale`: `getTripStatusInfo(trip, now, locale)`, `formatDateRange(..., locale)`, `formatDateIt(..., locale)`, `sectionCountLabel(section, locale)`, `matchesQuery(trip, q, locale)`, `fieldLabel(type, key, locale)`, `coverColorName(id, locale)`. Le date restano salvate in ISO `YYYY-MM-DD`.
9. **Assistente AI**: l'app invia `locale` nel corpo di `/api/ai/chat`; il server lo valida con `normalizeLocale` (default `it`) e lo usa per prompt di sistema, risposte demo, messaggi d'errore del provider e titoli delle sezioni nello snapshot. Se aggiungi comandi demo, aggiungili in **italiano e inglese** (`server/src/demo.ts`).
10. **Contenuti vs interfaccia**: cambiare lingua traduce l'interfaccia (e i template), non i dati scritti dall'utente né i messaggi già in chat. Il viaggio demo viene creato nella lingua attiva al momento del caricamento (`buildDemoTrip(now, locale)`, `loadDemoTrip(locale)`); se esiste già (`trip_demo_parigi`) viene riaperto così com'è.

### Flusso AI

11. Il server non scrive mai dati: esegue i tool su una copia del viaggio (`TripToolbox`), restituisce `{ reply, operations, mode, model }`; l'app valida (`parseOperations`) e applica le operazioni con `applyOperations(trip, ops, now, locale)` nello store. Le etichette delle operazioni mostrate in chat sono calcolate dall'app nella lingua corrente.
12. Limiti da mantenere in `server/src/chat.ts`: 20 messaggi di cronologia, 6 giri di tool, 40 chiamate/operazioni, corpo HTTP 512 KB, timeout provider 30 s (configurabile). Le chiavi API restano solo in `server/.env` (mai loggare, mai restituire dettagli sensibili).
13. La modalità demo è deterministica e senza rete: se modifichi i template o i titoli canonici, verifica che gli alias di sezione (`SECTION_ALIASES`, `SECTION_ALIASES_EN`) continuino a funzionare.

### Codice e stile

14. **React 19 + React Compiler lint**: niente `ref.current = ...` durante il render (usa `useEffect`), niente `setState` sincrono nel corpo di un `useEffect` (deriva lo stato o sposta in callback). Vedi `app/src/app/trip/[id]/index.tsx` (sezione attiva derivata) e `assistant.tsx` (`tripRef` aggiornato in effect).
15. **Tipi React Native 0.88**: i ref sono istanze, non componenti: `useRef<ScrollViewInstance>(null)`, `useRef<TextInputInstance>(null)`, `forwardRef<TextInputInstance, Props>`. Non usare `useRef<typeof ScrollView>`.
16. **Font display (Fraunces)**: lineHeight generoso per evitare il taglio dei glifi (es. `AppHeader` titolo 24/33, `paddingTop: 12`). Dopo modifiche all'header verifica visivamente su web.
17. **Expo Router con typed routes**: naviga con oggetti `router.push({ pathname: '/trip/[id]/item', params: { id, sectionId } })`. Le nuove schermate vanno registrate in `app/src/app/_layout.tsx` e, se modali, con `presentation: 'modal'`.
18. **Web output "single"**: `app/src/app/+html.tsx` NON viene usato; titolo/meta/sfondo di `index.html` sono rifiniti da `scripts/postbuild-web.mjs` dentro `npm run build:web`. Non aggiungere `+html.tsx`.
19. **Colori/stili**: usa `app/src/lib/theme.ts` (palette terracotta/crema/ink, `type.*`, `radius.*`, `shadow.*`). Componenti base in `app/src/components/`: `Button`, `IconButton`, `TextField`, `Chip`, `Banner`, `SectionTitle`, `ProgressBar`, `DateField`, `AppHeader`, `RichText`, `TripCard`, `ItemCard`, `TripForm`. La UI è solo tema chiaro.
20. **Dipendenze**: quelle native disponibili in Expo Go sono già installate. Il template Expo ha lasciato alcune dipendenze non usate (`@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-image`, `expo-device`, `expo-web-browser`, `reanimated`, `gesture-handler`, `worklets`): non peggiorano il bundle (tree-shaking/Metro) ma puoi rimuoverle con attenzione e verificando `expo export`.
21. **Navigazione e UX**: testi in italiano e inglese, tono amichevole; ogni pulsante/icona ha `accessibilityLabel` localizzato; i testi principali hanno `testID` stabili usati per test manuali/automazione.

## 4. Mappa dei file (dove mettere le mani)

| Cosa vuoi cambiare | File |
| --- | --- |
| Modello dati, operazioni AI, validazione | `packages/core/src/types.ts`, `operations.ts`, `sanitize.ts` |
| Template sezioni, campi, etichette IT/EN, colori | `packages/core/src/templates.ts` |
| Date, intervalli, stati viaggio IT/EN | `packages/core/src/dates.ts` |
| Viaggio demo IT/EN | `packages/core/src/demo.ts` |
| Stato app e azioni (crea/modifica/elimina, AI ops, demo) | `app/src/lib/store.tsx` |
| Stringhe UI IT/EN | `app/src/lib/translations.ts` + `app/src/lib/i18n.tsx` |
| Client server AI | `app/src/lib/ai.ts` |
| Client geo/suggerimenti/import (con cache locale) | `app/src/lib/geo.ts` |
| Promemoria locali (notifiche) | `app/src/lib/notifications.ts`, sync in `store.tsx` |
| Mappa Leaflet (WebView/iframe), ricerca luogo | `app/src/components/MapView.tsx`, `PlaceField.tsx` |
| Schede suggerimenti + filtri, lista valigia | `app/src/components/Suggestions.tsx`, `PackingSuggestions.tsx` |
| Logica geo/promemoria/valigia (core) | `packages/core/src/geo.ts`, `reminders.ts`, `packing.ts` |
| File allegati (nativo/IndexedDB) | `app/src/lib/attachments.ts` |
| Backup export/import | `app/src/lib/backup.ts` |
| Preferenze (URL server, chat) | `app/src/lib/settings.ts` |
| Tema | `app/src/lib/theme.ts` |
| Schermate | `app/src/app/index.tsx`, `settings.tsx`, `trip/new.tsx`, `trip/[id]/{index,edit,item,sections,assistant,map,import}.tsx` |
| Server HTTP / config | `server/src/http.ts`, `main.ts`, `config.ts`, `server/.env.example` |
| Orchestrazione AI + tool | `server/src/ai.ts` (tool e prompt), `chat.ts` (validazione, tool loop, errori) |
| Geo, suggerimenti, import, PDF, cache (server) | `server/src/geo.ts`, `suggest.ts`, `import.ts`, `pdf.ts`, `llm.ts`, `cache.ts` |
| Assistente demo IT/EN | `server/src/demo.ts` |
| Funzioni online | `server/src/geo.ts`, `suggest.ts`, `import.ts`, `cache.ts` |
| Script di supporto | `scripts/` + `start-bussola-server.cmd` (avvio server su Windows con indirizzo LAN) |
| Deploy server online | `Dockerfile`, `.dockerignore`, `render.yaml`, `docs/DEPLOY_ONLINE.md` |
| Documentazione | `README.md` (utente), `AGENTS.md` (regole operative), `docs/PROJECT_STATE.md` (stato e log), `docs/I18N.md` (internazionalizzazione), `docs/DEPLOY_ONLINE.md` (server online gratuito) |

### Build native ed EAS

22. **EAS compila dal commit Git**: prima di `eas build` committa tutto (`.gitignore` esclude `node_modules/`, `dist/`, `.expo/`, `app/android/`, `app/ios/`, `builds/`, `.env`). Non committare mai APK/AAB/IPA né chiavi (`*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `.env`).
23. **Profili in `app/eas.json`**: `development` (dev client, distribuzione interna, APK), `development-simulator` (simulatore iOS), `preview` (APK autonomo), `production` (store, `autoIncrement`). Non rimuovere `owner` né `extra.eas.projectId` da `app/app.json`.
24. **Development build ≠ app autonoma**: la build `development` contiene solo il dev client e carica il bundle da Metro (`npm run app` / `npx expo start --dev-client`) sulla stessa rete; per un'installazione che funziona da sola serve `preview` (Android APK) o `production`.
25. **Login EAS**: l'account è `zimogre` (account EAS: `@zimogre/bussola`; esiste anche `zimogria`). In ambienti non interattivi la build iOS `development` fallisce finché non ci sono credenziali Apple configurate (Apple ID + 2FA + dispositivo registrato con `npx eas device:create`): serve Apple Developer Program attivo. `eas login --device` richiede approvazione umana nel browser.
26. **Artefatti**: `eas build:download` salva nella cache di EAS CLI (`%LOCALAPPDATA%\Temp\eas-cli-nodejs\eas-build-run-cache`), non nella cwd; copia l'APK in `D:\bussola\builds\` con nome `bussola-<profilo>-<primi 8 caratteri id>.apk`.
27. **Server AI su dispositivo**: `localhost:8787` sul telefono non punta al PC; in Impostazioni va messo `http://<IP-del-PC>:8787` (stessa Wi-Fi, server su `0.0.0.0`) o un URL HTTPS pubblico. La modalità demo è del server (`server/src/demo.ts`), non dell'app: senza server il resto dell'app funziona, ma la chat dell'assistente mostra "server non raggiungibile".

### Luoghi, suggerimenti, promemoria (Sessione 4)

28. **«Prenotazioni e visite» = tipo interno `tickets`**: titoli in `templates.ts` (`Prenotazioni e visite` / `Bookings & visits`), titoli storici `Biglietti`/`Tickets` in `LEGACY_TITLES` così la migrazione non li tratta come rinomine. Non creare un nuovo `SectionType` per questo tab; i campi sono `place, type, address, date, time, price, confirmation, link`.
29. **`Item.geo` e `Item.reminder` sono opzionali** e passano sempre da `sanitizeGeo`/`sanitizeReminder` (core). Il promemoria funziona sugli elementi con campo `date` (+ `time`, default 09:00) ed è espresso in `minutesBefore` (1–86400). Le notifiche locali si sincronizzano dallo store (`syncReminders` in `app/src/lib/notifications.ts`); chiedi il permesso solo da un'azione utente (`requestNotificationPermission`), mai all'avvio. Sul web sono no-op.
30. **Servizi esterni solo dal server** (`server/src/geo.ts`, `suggest.ts`, `import.ts`): l'app non chiama mai direttamente Nominatim/Overpass/Wikivoyage (eccezione: tile Leaflet e link universali Google/Apple Maps). Il server usa `User-Agent` dedicato (`GEO_USER_AGENT`), rate limit su Nominatim (1 req/s) e Overpass, cache su disco in `server/.data/cache` (ignorata da git). Ogni nuova fonte deve avere cache, timeout e fallback.
31. **Suggerimenti con filtri**: ogni proposta espone `priceLevel` (1–3, stima) e, solo se disponibile nella fonte, `rating` (per ora stelle OSM delle strutture). Non spacciare stime per prezzi/recensioni reali: le recensioni complete si aprono su Google Maps. L'AI propone, l'utente aggiunge (nessuna scrittura automatica nel viaggio). Senza AI: Wikivoyage per i testi, Overpass/OSM per i POI.
32. **Mappa**: Leaflet + tile OpenStreetMap dentro `react-native-webview` (nativo) o iframe (web) in `components/MapView.tsx`; nessun SDK Google. Distanze/stime e URL sono in `packages/core/src/geo.ts` (`haversineMeters`, `estimateRoute`, `formatRouteEstimate`, `googleMapsDirectionsUrl`, `findTripBase`).
33. **Import prenotazione**: PDF fino a 10 MB in base64 (body HTTP fino a 12 MB), link solo http/https pubblici (blocca localhost/reti private), testo max 12000 caratteri. Con AI: `callAiJson` (`server/src/llm.ts`), altrimenti euristiche (`import.ts`). Il PDF resta allegato locale; il file viene eliminato se si esce senza salvare.
34. **Lista valigia**: catalogo statico in `packages/core/src/packing.ts` (`suggestPackingItems`), voci già presenti escluse per `catalogId` o titolo; `Item.catalogId` non va nei `fields` (non deve comparire nel form).
35. **Nuovi moduli nativi** (`expo-notifications`, `react-native-webview`, `expo-build-properties` con `usesCleartextTraffic` per il server LAN): dopo averli aggiunti o cambiato `app.json` serve una nuova build EAS (`preview`/`development`) per provarli su telefono. Su web le notifiche locali non esistono.
36. **Maven Central 429 e `buildFromSource`**: con Expo SDK 58 i moduli Expo sono AAR precompilati su Maven Central; i worker EAS possono ricevere `429 Too Many Requests` e far fallire Gradle (`Could not resolve expo.modules.*`). In `app/package.json` c'è `"expo": { "autolinking": { "buildFromSource": [".*"] } }` (+ plugin `app/plugins/withMavenCache.js`): i moduli vengono compilati dal sorgente e la build `preview` `ca5ff4af…` (27/12/2026) è riuscita in ~22 minuti. Non rimuovere l'opzione senza verificare una build EAS; la compilazione dal sorgente è più lenta ma non dipende dagli AAR precompilati.
37. **Richieste online: niente retry automatici infiniti (fix 27/12)**: le schede Cibo/Pernottamenti caricano una sola volta per chiave (`attemptedKey` in `Suggestions.tsx`); dopo un errore NON devono ripartire da sole — i retry sono solo manuali («Riprova»/«Aggiorna»). Mai tornare al pattern `useEffect → load() → setLoading(false) → load()` quando `loadedKey` non viene impostato in caso di errore. In `app/src/lib/geo.ts` le richieste lunghe (`timeoutMs >= 30000`: suggerimenti, import) fanno prima un preflight `/api/health` con timeout 6 s e cache 30 s, così un server irraggiungibile dà subito `geo.serverUnreachable` (con URL e istruzioni) invece di lasciare lo spinner per 60 s. Su telefono fisico `10.0.2.2` è l'alias dell'emulatore: Impostazioni mostra `settings.emulatorUrlWarning`; il default resta `10.0.2.2` su Android per l'emulatore.

38. **Server online (Render Free)**: `Dockerfile` + `.dockerignore` + `render.yaml` + guida `docs/DEPLOY_ONLINE.md`. L'app distingue server locale/online con `isLocalServerUrl` (core): in LAN preflight `/api/health` 6 s e timeout brevi; verso un server online preflight fino a 75 s (risveglio di un hosting gratuito), chat 90 s, messaggi dedicati `geo.remoteUnreachable`, `suggest.loadingRemote`, `settings.checkingRemote`, `ai.client.timeoutRemote`. Se aggiungi altre chiamate di rete dall'app, usa la stessa distinzione. Su Render Free il disco è effimero (cache persa a ogni risveglio/deploy) e il servizio va in pausa dopo 15 minuti: non contare sulla cache server per funzionalità indispensabili. Il Dockerfile installa solo i workspace `server` + `core` (`npm ci --workspace @bussola/server --workspace @bussola/core --include=dev`, ~110 MB) e avvia `node --import tsx server/src/main.ts`.

## 5. Workflow tipico di una sessione

1. Leggi `docs/PROJECT_STATE.md` (stato, ultime sessioni, backlog).
2. Controlla di essere in `D:\bussola` e che le dipendenze rispondano (`npm run typecheck` veloce come smoke test).
3. Implementa la modifica mantenendo gli invarianti qui sopra; aggiorna le traduzioni **entrambe** (IT + EN) e i test.
4. Esegui: `npm test`, `npm run typecheck`, `npm run lint`. Per modifiche UI/server: `npm run build:web`, avvia `npm run server` e `npm run preview`, verifica nel browser (console senza errori, flusso completo, lingua IT e EN).
5. Aggiorna `docs/PROJECT_STATE.md`: data, snapshot, esito verifiche, log sessione, roadmap. Aggiorna `README.md` se cambia qualcosa per l'utente finale.

### Definition of done

- [ ] `npm test` verde (aggiorna il conteggio in README, `AGENTS.md`, `docs/PROJECT_STATE.md` se aggiungi test)
- [ ] `npm run typecheck` pulito
- [ ] `npm run lint` pulito
- [ ] `npm run build:web` riesce
- [ ] Funzionalità verificata nella UI web in **italiano e inglese** (o motivo esplicito se non applicabile)
- [ ] `docs/PROJECT_STATE.md` aggiornato (log sessione + stato)

## 6. Trappole note

- **Spostamento del progetto**: i junction di `node_modules` puntano al percorso assoluto; ricorda `npm install` nella nuova posizione. Anche `.expo` e `app/dist` sono rigenerabili.
- **Chiave API**: `server/.env` è ignorato da git; non crearlo con valori reali in commit o esempi. Senza chiave il server parte in demo.
- **Server senza autenticazione**: va bene per LAN/locale; non esporlo a Internet senza reverse proxy/auth (vedi README §6.6).
- **Mock provider**: `scripts/mock-provider.mjs` si aspetta lo snapshot del sistema per `add_section`/`add_item`; se cambi il formato del prompt o i titoli, aggiornalo.
- **Test con date**: usare date fisse (`new Date(2026, 7, 12)`) e mai `new Date()` nei test; il viaggio demo è relativo a “oggi”.
- **File picker nei test browser automatizzati**: i pulsanti che aprono il picker nativo non sono cliccabili da un agente; per caricare file si può iniettare/rendere visibile l'`<input type=file>` e usare l'upload del browser. È solo una tecnica di test, non fa parte dell'app.
- **Screenshot**: quelli in `docs/screenshots/` sono catturati dalla build web (viewport 1000×700 CSS, DPR 1.25). Se cambi la UI, aggiorna gli screenshot principali.
- **Non testato in questo ambiente**: installazione degli APK su dispositivi reali e build iOS (mancano device/emulatore, macOS/Xcode e credenziali Apple Developer). Dal 27/12/2026 esistono APK Android `development` e `preview` in `builds/` (prodotti da EAS); le librerie native restano compatibili con Expo Go.
- **ESLint e `Notifications.AndroidImportance`**: è riesportato con `export *` e il plugin `import/namespace` non lo risolve; in `notifications.ts` ci sono due `eslint-disable-next-line import/namespace` motivati. Non rimuoverli senza verificare.
- **Wikivoyage**: molte pagine italiane usano prosa o template `{{eat}}`/`{{sleep}}` (non solo elenchi `*`); `extractWikiSectionEntries` gestisce commenti HTML, elenchi, template e paragrafi. Per città-divisione (es. Parigi IT) la sezione «Dove alloggiare» può essere vuota: le zone mancano senza AI (i POI OSM funzionano lo stesso).
- **Test automatici delle nuove funzioni**: i test server usano `fetchImpl` finto e `createJsonCache()` in memoria; non chiamano la rete reale. Nei test browser headless, `innerText` restituisce i testi con `text-transform: uppercase` (es. «INDICAZIONI», «COST»): non usarlo per verificare le etichette trasformate via stile.
- **Server dopo modifiche**: il server gira con `tsx` senza watch; dopo modifiche a `server/src` riavvialo (termina il processo sulla porta 8787 e `npm run server`). La cache su disco è in `server/.data/cache` (puoi svuotarla per forzare dati freschi).
