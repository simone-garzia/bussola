import { resolve } from 'node:path';

import { createJsonCache } from './cache';
import { effectiveMode, loadConfig } from './config';
import { createApiServer } from './http';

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
