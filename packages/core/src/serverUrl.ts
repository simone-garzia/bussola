/**
 * Riconosce se l'URL del server Bussola punta alla rete locale (PC/emulatore)
 * oppure a un server online (HTTPS pubblico).
 * Serve a scegliere timeout e messaggi giusti: un hosting gratuito può mettere
 * il server in pausa e impiegare fino a un minuto per riavviarsi al primo contatto.
 */
export function isLocalServerUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  let host: string;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `http://${value}`);
    host = url.hostname.toLowerCase();
  } catch {
    return true;
  }
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return true;
  // 10.0.2.2 è l'alias con cui l'emulatore Android raggiunge il PC.
  if (host === '10.0.2.2' || host.endsWith('.local') || host.endsWith('.localhost')) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10 || a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}
