/**
 * Rifinisce l'index.html generato da `expo export --platform web` (output "single"):
 * lingua italiana, titolo, meta tag e sfondo coerenti con l'app.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, 'app', 'dist', 'index.html');

if (!existsSync(file)) {
  console.error('app/dist/index.html non trovato: esegui prima «npm run export:web --workspace @bussola/app».');
  process.exit(1);
}

let html = readFileSync(file, 'utf8');

html = html.replace(/<html lang="[^"]*">/, '<html lang="it">');
html = html.replace('httpEquiv="X-UA-Compatible"', 'http-equiv="X-UA-Compatible"');
html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>Bussola · Organizza i tuoi viaggi</title>');

const extraHead = `    <meta name="theme-color" content="#F6F1E7" />
    <meta name="description" content="Bussola: organizza ogni viaggio con sezioni personalizzabili, allegati e un assistente AI. I dati restano sul tuo dispositivo." />
    <meta name="apple-mobile-web-app-title" content="Bussola" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <style>
      html, body { background-color: #F6F1E7; }
      body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
    </style>
  </head>`;
html = html.replace('</head>', extraHead);

writeFileSync(file, html, 'utf8');
console.log('index.html rifinito: lingua it, titolo, meta e sfondo Bussola.');
