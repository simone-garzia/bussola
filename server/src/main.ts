import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';

import { createJsonCache } from './cache';
import { effectiveMode, loadConfig } from './config';
import { createApiServer } from './http';

/** Indirizzi IPv4 della rete locale (Wi-Fi per primi), da usare sul telefono al posto di localhost. */
function lanAddresses(): { name: string; address: string }[] {
  const out: { name: string; address: string }[] = [];
  for (const [name, entries] of Object.entries(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) out.push({ name, address: entry.address });
    }
  }
  return out.sort((a, b) => {
    const aWifi = /wi-?fi|wlan|wireless/i.test(a.name) ? 0 : 1;
    const bWifi = /wi-?fi|wlan|wireless/i.test(b.name) ? 0 : 1;
    return aWifi - bWifi || a.name.localeCompare(b.name);
  });
}

const config = loadConfig();
// Cache su disco (server/.data/cache, ignorata da git): evita di ripetere
// chiamate a Nominatim/Overpass/routing tra un riavvio e l'altro.
const cacheDir = config.cacheDir ?? resolve(process.cwd(), '.data', 'cache');
const server = createApiServer(config, { cache: createJsonCache(cacheDir) });

server.listen(config.port, config.host, () => {
  const mode = effectiveMode(config);
  console.log('');
  console.log('🧭  Bussola AI server');
  console.log(`    In ascolto su http://localhost:${config.port} (host ${config.host})`);
  if (config.host === '0.0.0.0' || config.host === '::') {
    const addresses = lanAddresses();
    if (addresses.length) {
      console.log('    📱 Dal telefono (stessa Wi-Fi) imposta in Impostazioni → Indirizzo del server AI:');
      for (const entry of addresses) {
        console.log(`       http://${entry.address}:${config.port}   (${entry.name})`);
      }
    } else {
      console.log('    Nessun indirizzo LAN rilevato: controlla la connessione Wi-Fi/Ethernet del PC.');
    }
  }
  if (mode === 'ai') {
    console.log(`    Modalità AI  ·  modello: ${config.aiModel}  ·  provider: ${config.aiBaseUrl}`);
  } else {
    console.log('    Modalità DEMO  ·  nessuna AI_API_KEY configurata: risponde l’assistente locale.');
    console.log('    Per attivare l’AI copia server/.env.example in server/.env e imposta AI_API_KEY.');
  }
  console.log('');
});

function shutdown(signal: string) {
  console.log(`\n${signal} ricevuto, chiusura del server…`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
