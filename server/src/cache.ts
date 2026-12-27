import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Cache JSON semplice con scadenza (TTL): in memoria e, se `dir` è indicata,
 * anche su disco (un file per chiave, nome = sha1). Gli errori di I/O non
 * interrompono mai il servizio: la cache è un'ottimizzazione, non un requisito.
 */
export interface JsonCache {
  get<T>(key: string): T | undefined;
  set(key: string, value: unknown, ttlMs: number): void;
  delete(key: string): void;
}

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

export function createJsonCache(dir?: string, now: () => number = Date.now): JsonCache {
  const memory = new Map<string, CacheEntry>();
  const fileFor = (key: string) => (dir ? join(dir, `${createHash('sha1').update(key).digest('hex')}.json`) : '');

  const readDisk = (key: string): CacheEntry | null => {
    if (!dir) return null;
    try {
      const parsed: unknown = JSON.parse(readFileSync(fileFor(key), 'utf8'));
      if (typeof parsed !== 'object' || parsed === null) return null;
      const entry = parsed as CacheEntry;
      if (typeof entry.expiresAt !== 'number' || entry.expiresAt <= now()) return null;
      return entry;
    } catch {
      return null;
    }
  };

  return {
    get<T>(key: string): T | undefined {
      const mem = memory.get(key);
      if (mem) {
        if (mem.expiresAt > now()) return mem.value as T;
        memory.delete(key);
      }
      const disk = readDisk(key);
      if (disk) {
        memory.set(key, disk);
        return disk.value as T;
      }
      return undefined;
    },
    set(key: string, value: unknown, ttlMs: number): void {
      const entry: CacheEntry = { expiresAt: now() + Math.max(0, ttlMs), value };
      memory.set(key, entry);
      if (!dir) return;
      try {
        mkdirSync(dir, { recursive: true });
        writeFileSync(fileFor(key), JSON.stringify(entry), 'utf8');
      } catch {
        // cache su disco non disponibile: resta quella in memoria
      }
    },
    delete(key: string): void {
      memory.delete(key);
      if (!dir) return;
      try {
        unlinkSync(fileFor(key));
      } catch {
        // file assente: niente da fare
      }
    },
  };
}
