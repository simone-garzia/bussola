/**
 * Rifinisce l'export web di Expo (`expo export --platform web`, output "single"):
 * - lingua italiana, titolo, meta tag e sfondo coerenti con l'app;
 * - copia in dist le risorse PWA di app/public (icone, manifest);
 * - collega manifest e apple-touch-icon per «Aggiungi alla schermata Home» su iPhone;
 * - genera un service worker con precache di tutti i file (l'app si apre anche offline);
 * - crea 404.html come copia di index.html per i deep link (es. /trip/... su Render).
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'app', 'dist');
const file = resolve(dist, 'index.html');

if (!existsSync(file)) {
  console.error('app/dist/index.html non trovato: esegui prima «npm run export:web --workspace @bussola/app».');
  process.exit(1);
}

// 1. Risorse statiche PWA (icone, manifest) → radice di dist.
const publicDir = resolve(root, 'app', 'public');
if (existsSync(publicDir)) {
  for (const name of readdirSync(publicDir)) {
    const from = resolve(publicDir, name);
    if (statSync(from).isFile()) copyFileSync(from, resolve(dist, name));
  }
}

// 2. Ritocchi all'index.html.
let html = readFileSync(file, 'utf8');

html = html.replace(/<html lang="[^"]*">/, '<html lang="it">');
html = html.replace('httpEquiv="X-UA-Compatible"', 'http-equiv="X-UA-Compatible"');
html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>Bussola · Organizza i tuoi viaggi</title>');
// viewport-fit=cover: su iPhone standalone (schermata Home) servono le aree sicure (notch, barra home).
html = html.replace(
  /<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
);

const headMarkers = [
  'rel="manifest"',
  'rel="apple-touch-icon"',
  'apple-mobile-web-app-status-bar-style',
  'serviceWorker',
];
const hasHead = headMarkers.every((marker) => html.includes(marker));

if (!hasHead) {
  const extraHead = `    <meta name="theme-color" content="#F6F1E7" />
    <meta name="description" content="Bussola: organizza ogni viaggio con sezioni personalizzabili, allegati e un assistente AI. I dati restano sul tuo dispositivo." />
    <meta name="apple-mobile-web-app-title" content="Bussola" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="format-detection" content="telephone=no" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
    <style>
      html, body { background-color: #F6F1E7; }
      body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      /* Su iPhone standalone con tema scuro il fondo dietro le aree sicure resta scuro. */
      @media (prefers-color-scheme: dark) {
        html, body { background-color: #11181C; }
      }
    </style>
  </head>`;
  html = html.replace('</head>', extraHead);
}

if (!html.includes('serviceWorker')) {
  const swScript = `    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
      }
    </script>
  </body>`;
  html = html.replace('</body>', swScript);
}

writeFileSync(file, html, 'utf8');

// 3. 404.html: copia dell'app per i deep link serviti da hosting statici (Render usa 404.html se presente).
writeFileSync(resolve(dist, '404.html'), html, 'utf8');

// 4. Service worker: precache di tutti i file generati (app shell offline) con cache versionata.
function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

const skip = new Set(['sw.js', '404.html', 'metadata.json']);
const files = listFiles(dist)
  .map((full) => '/' + relative(dist, full).split(sep).join('/'))
  .filter((url) => !skip.has(url.slice(1)))
  .sort();
// '/index.html' va in testa; '/' viene servito dalla cache come navigazione offline.
const precache = ['/index.html', ...files.filter((url) => url !== '/index.html')];
const hash = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 12);

const sw = `/* Generato da scripts/postbuild-web.mjs — non modificare a mano. */
const CACHE = 'bussola-web-${hash}';
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('bussola-web-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Solo risorse del sito: le chiamate al server Bussola (altro dominio) restano di rete.
  if (url.origin !== self.location.origin) return;

  // Navigazioni (pagina o deep link): sempre l'app shell in cache, così funziona anche offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((cached) => cached || fetch(request).catch(() => caches.match('/index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/index.html'));
    })
  );
});
`;
writeFileSync(resolve(dist, 'sw.js'), sw, 'utf8');

console.log(
  `index.html rifinito: lingua it, titolo, PWA (manifest, icone, service worker con ${precache.length} file, cache ${hash}).`,
);
