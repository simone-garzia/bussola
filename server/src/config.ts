export type AiModeSetting = 'auto' | 'ai' | 'demo';
export type EffectiveMode = 'ai' | 'demo';

export interface ServerConfig {
  port: number;
  host: string;
  /** Base URL compatibile OpenAI, senza slash finale. */
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
  aiMode: AiModeSetting;
  aiTimeoutMs: number;
  aiExtraHeaders: Record<string, string>;
  corsOrigin: string;
  /** User-Agent inviato ai servizi OpenStreetMap (Nominatim/Overpass): obbligatorio per le policy. */
  geoUserAgent?: string;
  nominatimUrl?: string;
  routingUrl?: string;
  overpassUrl?: string;
  wikivoyageUrlIt?: string;
  wikivoyageUrlEn?: string;
  /** Endpoint Open-Meteo per le previsioni meteo (gratuito, senza chiave). */
  openMeteoUrl?: string;
  /** Cartella per la cache su disco di geocodifica, percorsi e suggerimenti. */
  cacheDir?: string;
}

export const DEFAULT_GEO_USER_AGENT = 'Bussola/1.0 (local-first travel planner; personal use)';
export const DEFAULT_NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
export const DEFAULT_ROUTING_URL = 'https://routing.openstreetmap.de';
export const DEFAULT_OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const DEFAULT_WIKIVOYAGE_URL_IT = 'https://it.wikivoyage.org/w/api.php';
export const DEFAULT_WIKIVOYAGE_URL_EN = 'https://en.wikivoyage.org/w/api.php';

function intFromEnv(value: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseExtraHeaders(raw: string | undefined): Record<string, string> {
  if (!raw?.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && key.trim()) out[key.trim()] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const modeRaw = (env.AI_MODE ?? 'auto').toLowerCase();
  const aiMode: AiModeSetting = modeRaw === 'ai' || modeRaw === 'demo' ? modeRaw : 'auto';
  return {
    port: intFromEnv(env.PORT, 8787, 1, 65535),
    host: (env.HOST ?? '0.0.0.0').trim() || '0.0.0.0',
    aiBaseUrl: (env.AI_BASE_URL ?? 'https://api.openai.com/v1').trim().replace(/\/+$/, ''),
    aiApiKey: (env.AI_API_KEY ?? '').trim(),
    aiModel: (env.AI_MODEL ?? 'gpt-4o-mini').trim() || 'gpt-4o-mini',
    aiMode,
    aiTimeoutMs: intFromEnv(env.AI_TIMEOUT_MS, 30_000, 2_000, 120_000),
    aiExtraHeaders: parseExtraHeaders(env.AI_EXTRA_HEADERS),
    corsOrigin: (env.CORS_ORIGIN ?? '*').trim() || '*',
    geoUserAgent: (env.GEO_USER_AGENT ?? DEFAULT_GEO_USER_AGENT).trim() || DEFAULT_GEO_USER_AGENT,
    nominatimUrl: (env.NOMINATIM_URL ?? DEFAULT_NOMINATIM_URL).trim().replace(/\/+$/, '') || DEFAULT_NOMINATIM_URL,
    routingUrl: (env.ROUTING_URL ?? DEFAULT_ROUTING_URL).trim().replace(/\/+$/, '') || DEFAULT_ROUTING_URL,
    overpassUrl: (env.OVERPASS_URL ?? DEFAULT_OVERPASS_URL).trim() || DEFAULT_OVERPASS_URL,
    wikivoyageUrlIt: (env.WIKIVOYAGE_URL_IT ?? DEFAULT_WIKIVOYAGE_URL_IT).trim() || DEFAULT_WIKIVOYAGE_URL_IT,
    wikivoyageUrlEn: (env.WIKIVOYAGE_URL_EN ?? DEFAULT_WIKIVOYAGE_URL_EN).trim() || DEFAULT_WIKIVOYAGE_URL_EN,
    openMeteoUrl: (env.OPEN_METEO_URL ?? 'https://api.open-meteo.com/v1/forecast').trim() || 'https://api.open-meteo.com/v1/forecast',
    cacheDir: (env.GEO_CACHE_DIR ?? '').trim() || undefined,
  };
}

/** Modalità effettiva: in "auto" si usa l'AI solo se c'è una chiave API. */
export function effectiveMode(config: ServerConfig): EffectiveMode {
  if (config.aiMode === 'demo') return 'demo';
  if (config.aiMode === 'ai') return 'ai';
  return config.aiApiKey ? 'ai' : 'demo';
}
