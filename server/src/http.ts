import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import { AiError } from './ai';
import { RequestError, handleChat, type ChatDeps } from './chat';
import { effectiveMode, type ServerConfig } from './config';

export interface ApiServerDeps extends ChatDeps {
  log?: (line: string) => void;
}

const MAX_BODY_BYTES = 512 * 1024;

function readBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBytes) {
        settled = true;
        reject(new RequestError('La richiesta è troppo grande (massimo 512 KB).', 413, 'payload_too_large'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });
    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const buffer = await readBody(req, MAX_BODY_BYTES);
  const text = buffer.toString('utf8').trim();
  if (!text) throw new RequestError('Corpo della richiesta mancante.', 400, 'empty_body');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestError('JSON non valido nel corpo della richiesta.', 400, 'invalid_json');
  }
}

export function createApiServer(config: ServerConfig, deps: ApiServerDeps = {}): Server {
  const log = deps.log ?? ((line: string) => console.log(line));

  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const startedAt = Date.now();
    const method = req.method ?? 'GET';
    let path = '/';
    try {
      path = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      path = '/';
    }

    const corsHeaders: Record<string, string> = {
      'Access-Control-Allow-Origin': config.corsOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };

    const send = (status: number, body: unknown, logIt = true) => {
      if (res.headersSent) return;
      res.writeHead(status, {
        ...corsHeaders,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(body));
      if (logIt) log(`${method} ${path} → ${status} (${Date.now() - startedAt} ms)`);
    };

    if (method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    const handle = async () => {
      if (method === 'GET' && path === '/api/health') {
        const mode = effectiveMode(config);
        send(200, {
          ok: true,
          service: 'bussola-ai',
          mode,
          model: mode === 'ai' ? config.aiModel : null,
        });
        return;
      }

      if (method === 'POST' && path === '/api/ai/chat') {
        const body = await readJson(req);
        const response = await handleChat(config, body, { fetchImpl: deps.fetchImpl, now: deps.now });
        send(200, response);
        return;
      }

      if (method === 'GET' && path === '/') {
        send(200, {
          service: 'bussola-ai',
          endpoints: { health: 'GET /api/health', chat: 'POST /api/ai/chat' },
        });
        return;
      }

      send(404, { error: 'Endpoint non trovato. Usa GET /api/health o POST /api/ai/chat.', code: 'not_found' });
    };

    handle().catch((error: unknown) => {
      if (error instanceof RequestError) {
        send(error.status, { error: error.message, code: error.code });
        return;
      }
      if (error instanceof AiError) {
        send(error.status, { error: error.message, code: error.code });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      log(`Errore imprevisto su ${method} ${path}: ${message}`);
      send(500, { error: 'Errore interno del server.', code: 'internal_error' });
    });
  });
}
