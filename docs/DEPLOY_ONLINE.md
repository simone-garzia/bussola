# Server online gratuito per Bussola

> **✅ Deploy completato il 27/12/2026 — server online attivo e verificato**
>
> - **URL da usare nell'app** (Impostazioni → URL server AI): **https://bussola-server-e8av.onrender.com**
> - Servizio Render `bussola-server-e8av` (`srv-dcomtvcipgvc7381kiog`) · blueprint `bussola` (`exs-dcomttuk1f9s73c87db0`) · workspace `My Workspace` · regione Francoforte · piano **Free** · modalità **demo** (nessuna `AI_API_KEY`)
> - Repo GitHub pubblico: https://github.com/simone-garzia/bussola (account `simone-garzia`), branch `main`
> - Verifiche: `/api/health` 200 `{"ok":true,"service":"bussola-ai","mode":"demo"}`; ricerca luoghi (Colosseo); percorso a piedi (2,06 km / 27 min); Cibo Parigi (3 piatti Wikivoyage + 12 locali OSM); Pernottamenti Siena (8 strutture OSM); import prenotazione (data, ora, codice); chat demo.
> - **Overpass**: dal worker Render `overpass-api.de` non rispondeva (0 locali); aggiunto fallback su specchi pubblici nel server (commit `8358516`) e `OVERPASS_URL=https://overpass.private.coffee/api/interpreter` tra le env del servizio (anche in `render.yaml`). Dopo il redeploy i locali/strutture OSM arrivano regolarmente.
> - **Sessione 10 — nuove API online** (deploy `dep-dconm1lckfvc7399lqs0`, commit `83bb5de`/`056fbf6`): `GET /api/weather?destination=Roma&lang=it` 200 (Open-Meteo); `/api/geo/route` con `geometry` (polilinea OSRM); `/api/suggest/food` con `prefs` stile/budget (verificato vegetarian + low → 3 piatti + 3 locali); **OCR foto** su `/api/import/booking` con `imageBase64` (foto PNG di prova → data/ora/codice corretti in ~9 s; immagine corrotta → 422 `image_invalid` senza crash). `tesseract.js` scarica il modello linguistico al primo uso (non è nel repo: `*.traineddata` è in `.gitignore`).
> - **Web app / PWA gratuita (nessun account Apple)**: **https://bussola-web.onrender.com** — Render Static Site `bussola-web` (`srv-dcoou46c6qcc738trvng`, deploy `dep-dcoou4ec6qcc738ts0i0`), build `npm ci && npm run build:web` → `app/dist`, env `EXPO_PUBLIC_AI_SERVER_URL=https://bussola-server-e8av.onrender.com`, rewrite `/* → /index.html` (regola `rdr-dcoov0rtqb8s738herpg`). Da iPhone: Safari → Condividi → «Aggiungi alla schermata Home». Service worker con precache (99 file) verificato online; manifest, icone 180/192/512, deep link (`/trip/.../today` → 200) e onboarding → viaggio demo verificati in browser. Descritta in `render.yaml`.
> - **Aggiornamenti**: `git push` su `main` (autoDeploy attivo); se il deploy non parte da solo: `render deploys create srv-dcomtvcipgvc7381kiog --confirm` (server) o `render deploys create srv-dcoou46c6qcc738trvng --confirm` (web) oppure *Manual Deploy* nel pannello Render.
> - **Nota app**: l'APK `cc927ca4` è precedente agli adattamenti per il server online (preflight fino a 75 s). Con Render in pausa (dopo 15 min) il primo controllo può scadere in 6 s: riprovare dopo 30–60 s. Una nuova build con `EXPO_PUBLIC_AI_SERVER_URL` preimpostato elimina anche la configurazione manuale.
>
> Le sezioni seguenti restano la procedura di riferimento (per ricreare il servizio da zero o capire come funziona).

Questa guida spiega come spostare il server Bussola dal PC a un servizio online gratuito, così che l'app sul telefono funzioni anche senza PC accesso e anche fuori casa (dati mobili).

**Cosa va online:** solo il server Node (`server/` + `packages/core/`): API per suggerimenti Cibo/Pernottamenti, ricerca luoghi, percorsi (con tracciato), meteo, import prenotazioni (PDF/link/testo/foto OCR), assistente (demo/AI). **I dati dell'utente restano sul telefono** (viaggi, allegati, checklist, backup): il server non salva nulla dei viaggi, solo una cache temporanea delle risposte pubbliche (Wikivoyage/OpenStreetMap/routing/meteo) che si può perdere a ogni riavvio.

---

## 1. Scelta dell'hosting: Render (piano Free)

Abbiamo preparato il progetto per **Render** (https://render.com), perché:

- piano **Free** senza carta di credito (750 ore istanza/mese, 512 MB RAM, 5 GB di banda);
- deploy diretto dal repository GitHub tramite **Blueprint** (`render.yaml` già nel repo) e **Dockerfile** già pronto;
- URL **HTTPS** pubblico incluso (`https://<servizio>.onrender.com`), certificato gestito da Render;
- ridistribuzione automatica a ogni `git push`.

**Limite da conoscere:** sul piano Free Render mette il servizio **in pausa dopo 15 minuti senza traffico**; al primo contatto può servire **fino a ~1 minuto** per il risveglio (cold start). L'app è stata adattata: verso un server online aspetta fino a ~75 secondi per il controllo `/api/health`, mostra «Se il server online è in pausa, il primo caricamento può richiedere fino a un minuto» e poi carica i risultati. Dopo il risveglio le richieste sono rapide (1–3 s). Il sonno non consuma le ore gratuite.

Alternative gratuite (situazione al 27/12/2026, verificare sempre i termini correnti):

| Servizio | Gratis | Sonno / risveglio | Carta | Note |
| --- | --- | --- | --- | --- |
| **Render** (scelto) | 750 h/mese, 512 MB, 5 GB banda | 15 min → ~1 min | No | Blueprint + Dockerfile pronti; niente disco persistente |
| Railway | $5 di crediti/mese | 5–10 min | No (piano Free) | Possibile deploy da repo; crediti esauriti = servizio sospeso |
| Fly.io | $5/mese solo con carta | Nessun sonno forzato | Sì | Sempre accesso ~$2–3/mese di consumo; rischio addebiti oltre i $5 |
| SnapDeploy | 4 container, 100 h/mese | 15 min | No | Alternativa più recente, meno nota |
| VPS Oracle Cloud Always Free | VM sempre accessa | Mai | Sì | Sempre accesso ma setup manuale (Linux, Nginx, HTTPS, firewall); opzione futura se serve continuità |

> Un servizio **sempre accesso senza carta** e senza sonno, al 27/12/2026, non esiste tra i PaaS gratuiti: il sonno è il compromesso del piano gratuito. Se in futuro il ritardo di ~1 minuto dà fastidio, le strade sono un VPS always-free (Oracle) o il piano Render Starter (~7 $/mese).

---

## 2. File già pronti nel repository

| File | Ruolo |
| --- | --- |
| `Dockerfile` | Immagine Node 22 che installa **solo** i workspace `server` + `core` (~110 MB di `node_modules`), copia i sorgenti ed esegue `node --import tsx server/src/main.ts` |
| `.dockerignore` | Esclude app, build, node_modules, `.env`, dati locali e documenti dal contesto Docker |
| `render.yaml` | Blueprint Render: web service Docker `bussola-server`, `plan: free`, regione Francoforte, health check `/api/health`, `AI_MODE=auto`, `CORS_ORIGIN=*` |
| `server/src/main.ts` | Già compatibile: legge `PORT` e `HOST` dall'ambiente (Render imposta `PORT=10000`), ascolta su `0.0.0.0` |
| `app` (`lib/ai.ts`, `lib/geo.ts`, `Suggestions.tsx`, `settings.tsx`, core `serverUrl.ts`) | Timeout lunghi per server online, messaggi di “risveglio”, riconoscimento server locale/online |

Il server è stato provato in una cartella pulita con gli stessi passi del Dockerfile: `npm ci --workspace @bussola/server --workspace @bussola/core --include=dev` (11 pacchetti, 110 MB) → avvio con `PORT=8791` → `/api/health` 200, suggerimenti Verona 200 in 3,2 s, chat demo 200. Il container Docker non è stato costruito qui (Docker non è installato in questo ambiente), ma i comandi eseguiti dal Dockerfile sono stati verificati.

---

## 3. Procedura passo-passo (una volta sola)

Servono due account gratuiti: **GitHub** (per il repository) e **Render** (che si registra con GitHub). Tempo: ~15 minuti, più ~3–5 minuti per il primo deploy.

### 3.1 Mettere il progetto su GitHub

Il repository locale è già inizializzato e con i commit pronti (`D:\bussola`, branch `main`).

1. Crea un repository nuovo su GitHub (https://github.com/new), per esempio `bussola` — consigliato **Private**.
2. Collega e carica (Render può leggere anche i repo privati tramite l'app GitHub):
   ```powershell
   cd D:\bussola
   git remote add origin https://github.com/<tuo-utente>/bussola.git
   git push -u origin main
   ```
   Se GitHub chiede di autenticarti, usa un Personal Access Token come password (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained token con permesso *Contents: Read and write* sul repo `bussola`) oppure GitHub Desktop.
3. Verifica che su GitHub **non** ci siano `server/.env`, `.apk` o `node_modules` (sono già esclusi da `.gitignore`).

### 3.2 Creare il servizio su Render (Blueprint)

1. Vai su https://dashboard.render.com → **Sign up / Sign in with GitHub** (nessuna carta richiesta per il piano Free).
2. **New +** → **Blueprint** → autorizza Render ad accedere al repository `bussola` → selezionalo.
3. Render legge `render.yaml`: servizio `bussola-server`, piano Free, regione Francoforte, Docker. Premi **Apply / Deploy**.
4. Attendi la prima build (qualche minuto). Quando lo stato è **Live**, nella pagina del servizio trovi l'indirizzo pubblico, del tipo:
   `https://bussola-server-xxxx.onrender.com`
5. Prova l'indirizzo nel browser: `https://bussola-server-xxxx.onrender.com/api/health` → deve rispondere
   `{"ok":true,"service":"bussola-ai","mode":"demo","model":null}` (la prima apertura dopo una pausa può richiedere ~1 minuto).

### 3.3 (Opzionale) Attivare l'AI vera

Nel pannello Render del servizio → **Environment** → aggiungi:

- `AI_API_KEY` = la tua chiave (OpenAI, OpenRouter, Groq, Ollama raggiungibile, ecc.)
- eventualmente `AI_BASE_URL`, `AI_MODEL`, `AI_EXTRA_HEADERS` (vedi `server/.env.example`)

Salva: Render riavvia il servizio. `/api/health` mostrerà `"mode":"ai"` e `"model":"..."`. Senza chiave tutto funziona in modalità demo + Wikivoyage/OpenStreetMap.

### 3.4 Collegare l'app al server online

1. Nell'app (APK con il fix, `builds/bussola-preview-cc927ca4.apk` o successivo): **Impostazioni → Indirizzo del server AI** → incolla `https://bussola-server-xxxx.onrender.com` → **Verifica connessione**.
2. Con l'APK `cc927ca4` la verifica ha un timeout di 6 s: se il servizio era in pausa, al primo tentativo può comparire “non raggiungibile” mentre Render si sveglia; aspetta ~30–60 s e tocca **Riprova/Verifica** una seconda volta.
3. Le versioni dell'app successive (con il supporto “server online”) hanno timeout lunghi e messaggio di attesa dedicato: puoi anche preimpostare l'URL nella build con la variabile `EXPO_PUBLIC_AI_SERVER_URL`, così gli utenti non devono inserirlo:
   ```powershell
   cd D:\bussola\app
   npx eas-cli env:create --environment preview --name EXPO_PUBLIC_AI_SERVER_URL --value https://bussola-server-xxxx.onrender.com --visibility plainText
   # poi nuova build: npx eas-cli build -p android --profile preview
   ```
   (In alternativa, per uso personale, basta inserire l'URL una volta in Impostazioni: resta salvato sul telefono.)
4. Prova sul telefono, anche con i dati mobili (non serve più la stessa Wi-Fi): **Cibo → Cosa mangiare**, **Pernottamenti → Dove dormire**, ricerca luogo/mappa, import, assistente.

---

## 4. Dopo il deploy: aggiornamenti e manutenzione

- **Aggiornare il server:** modifica il codice, `git commit` + `git push` → Render ricostruisce e ridistribuisce da solo (`autoDeploy: true`).
- **Log:** Render → servizio → **Logs** (stessi log del server locale: `GET /api/health → 200`, errori, ecc.).
- **Cache:** su Render Free il disco è effimero; `server/.data/cache` si azzera a ogni riavvio/sonno. I dati utente non sono sul server. La prima richiesta per una destinazione può quindi rifare le chiamate a Wikivoyage/Overpass (1–5 s).
- **Limiti Free da tenere d'occhio:** 750 ore istanza/mese (un servizio sempre accesso consumerebbe ~744 h; con le pause si resta sotto), 5 GB banda/mese (l'uso personale è nell'ordine di pochi MB), 512 MB RAM (il server demo/geo ne usa molti meno; l'import di PDF grandi con AI potrebbe avvicinarsi al limite).
- **Sicurezza:** il server non ha autenticazione (come in LAN). L'URL Render è pubblico: non condividerlo in giro. Senza `AI_API_KEY` il rischio è solo consumo delle API gratuite (Overpass/Nominatim hanno policy di fair use). Se aggiungi una chiave AI a pagamento, tienila privata e valuta autenticazione/rate limit prima di diffondere l'URL.
- **CORS:** `CORS_ORIGIN=*` va bene per l'app mobile; se pubblichi anche la web app su un dominio tuo, puoi restringere `CORS_ORIGIN` a quel dominio da Render → Environment.
- **Costi:** piano Free di Render = 0 €; l'AI vera è opzionale e si paga solo il consumo del provider scelto.

---

## 5. Checklist di collaudo del server online

- [ ] `https://<servizio>.onrender.com/api/health` → `{"ok":true,"service":"bussola-ai","mode":"demo",...}`
- [ ] Dopo 15+ minuti di pausa, il primo `/api/health` risveglia il servizio (fino a ~1 minuto) e risponde 200
- [ ] `POST /api/suggest/food` con `{"destination":"Parigi","locale":"it"}` → piatti + locali (`sources` con `wikivoyage`/`osm` o `ai`)
- [ ] `POST /api/suggest/stays` → zone/strutture
- [ ] `GET /api/geo/search?q=Colosseo&lang=it` → risultati
- [ ] `POST /api/ai/chat` → `mode` `demo` (senza chiave) o `ai` (con `AI_API_KEY`)
- [ ] Dall'app: Impostazioni → Verifica connessione; Cibo/Pernottamenti; assistente; import
- [ ] Dopo 15+ minuti di pausa: l'app mostra l'attesa e poi i risultati (o «Riprova» con APK `cc927ca4`)
- [ ] (Opzionale) rifare una build `preview` con `EXPO_PUBLIC_AI_SERVER_URL` impostato per avere l'app già pronta senza configurazione

---

## 6. Tornare al PC (o usare entrambi)

In Impostazioni puoi cambiare indirizzo quando vuoi: `http://<IP-del-PC>:8787` per il server locale con `start-bussola-server.cmd`, `https://<servizio>.onrender.com` per quello online. Il server online e quello locale usano lo stesso codice; i dati dell'app sono gli stessi (restano sul telefono).
