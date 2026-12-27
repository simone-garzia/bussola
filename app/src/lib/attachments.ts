import { newId, normalizeLink, type Attachment, type Locale } from '@bussola/core';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { translate } from './i18n';

/** Limite per singolo allegato: 20 MB. */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const MAX_ATTACHMENT_LABEL = '20 MB';

const DB_NAME = 'bussola-files';
const STORE_NAME = 'files';
const DIR_NAME = 'bussola-attachments';
const WEB_URI_PREFIX = 'idb://';

// ─────────────────────────────────────────────────────────────────────────────
// Web: i file vengono salvati come Blob in IndexedDB; l'uri è "idb://<id>".
// ─────────────────────────────────────────────────────────────────────────────

function openDb(locale: Locale): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error(translate(locale, 'attach.browserNoStore')));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(translate(locale, 'attach.openDb')));
  });
}

async function idbPut(key: string, blob: Blob, locale: Locale): Promise<void> {
  const db = await openDb(locale);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error(translate(locale, 'attach.saveFail')));
      tx.onabort = () => reject(tx.error ?? new Error(translate(locale, 'attach.saveAbort')));
    });
  } finally {
    db.close();
  }
}

async function idbGet(key: string, locale: Locale): Promise<Blob | null> {
  const db = await openDb(locale);
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error(translate(locale, 'attach.readFail')));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(key: string): Promise<void> {
  try {
    const db = await openDb('it');
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } finally {
      db.close();
    }
  } catch {
    // niente da fare
  }
}

function blobToBase64(blob: Blob, locale: Locale = 'it'): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error(translate(locale, 'attach.readFail')));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

// ─────────────────────────────────────────────────────────────────────────────
// Nativo: i file vengono copiati in <documenti>/bussola-attachments/<id>_<nome>.
// ─────────────────────────────────────────────────────────────────────────────

function safeFileName(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (base || 'file').slice(-80);
}

function nativeDir(): Directory {
  const dir = new Directory(Paths.document, DIR_NAME);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

// ─────────────────────────────────────────────────────────────────────────────
// API pubblica
// ─────────────────────────────────────────────────────────────────────────────

/** Apre il selettore di documenti (o immagini, con `mimeFilter`) e salva il file scelto nello storage dell'app. */
export async function pickAndStoreFile(locale: Locale = 'it', mimeFilter: string = '*/*'): Promise<Attachment | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: mimeFilter,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const name = asset.name || 'File';
  const declaredSize = typeof asset.size === 'number' ? asset.size : 0;
  if (declaredSize > MAX_ATTACHMENT_BYTES) {
    throw new Error(translate(locale, 'attach.tooLarge', { name, limit: MAX_ATTACHMENT_LABEL }));
  }
  const id = newId('att');
  const createdAt = new Date().toISOString();
  const fallbackMime = asset.mimeType || 'application/octet-stream';

  if (Platform.OS === 'web') {
    let blob: Blob | null = asset.file ?? null;
    if (!blob) {
      const response = await fetch(asset.uri);
      blob = await response.blob();
    }
    if (blob.size > MAX_ATTACHMENT_BYTES) {
      throw new Error(translate(locale, 'attach.tooLarge', { name, limit: MAX_ATTACHMENT_LABEL }));
    }
    await idbPut(id, blob, locale);
    return {
      id,
      name,
      mimeType: blob.type || fallbackMime,
      size: blob.size,
      kind: 'file',
      uri: `${WEB_URI_PREFIX}${id}`,
      createdAt,
    };
  }

  const source = new File(asset.uri);
  const dir = nativeDir();
  const dest = new File(dir, `${id}_${safeFileName(name)}`);
  await source.copy(dest);
  const size = declaredSize || (typeof dest.size === 'number' ? dest.size : 0);
  if (size > MAX_ATTACHMENT_BYTES) {
    try {
      dest.delete();
    } catch {
      // ignora
    }
    throw new Error(translate(locale, 'attach.tooLarge', { name, limit: MAX_ATTACHMENT_LABEL }));
  }
  return {
    id,
    name,
    mimeType: fallbackMime,
    size,
    kind: 'file',
    uri: dest.uri,
    createdAt,
  };
}

/** Crea un allegato di tipo link (senza file). Restituisce null se l'URL non è valido. */
export function createLinkAttachment(rawLabel: string, rawUrl: string): Attachment | null {
  const url = normalizeLink(rawUrl);
  if (!url) return null;
  return {
    id: newId('att'),
    name: rawLabel.trim().slice(0, 200) || url.replace(/^https?:\/\//i, '').slice(0, 80),
    mimeType: 'text/uri-list',
    size: 0,
    kind: 'link',
    uri: url,
    createdAt: new Date().toISOString(),
  };
}

const objectUrlCache = new Map<string, string>();

/** Restituisce un URI apribile (object URL sul web, uri locale su nativo). null se il file manca. */
export async function resolveAttachmentUri(att: Attachment, locale: Locale = 'it'): Promise<string | null> {
  if (att.kind === 'link') return att.uri;
  if (Platform.OS !== 'web') {
    const file = new File(att.uri);
    return file.exists ? file.uri : null;
  }
  const cached = objectUrlCache.get(att.id);
  if (cached) return cached;
  const blob = await idbGet(att.id, locale);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(att.id, url);
  return url;
}

function sharingUti(mimeType: string): string {
  if (mimeType === 'application/pdf') return 'com.adobe.pdf';
  if (mimeType.startsWith('image/')) return 'public.image';
  if (mimeType.startsWith('text/')) return 'public.plain-text';
  return 'public.data';
}

/** Apre un allegato: link nel browser, file con il visualizzatore/condivisione di sistema. */
export async function openAttachment(att: Attachment, locale: Locale = 'it'): Promise<void> {
  if (att.kind === 'link') {
    const url = normalizeLink(att.uri);
    if (!url) throw new Error(translate(locale, 'attach.linkInvalid'));
    await Linking.openURL(url);
    return;
  }
  if (Platform.OS === 'web') {
    const url = await resolveAttachmentUri(att, locale);
    if (!url) throw new Error(translate(locale, 'attach.webMissing'));
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) throw new Error(translate(locale, 'attach.webPopup'));
    return;
  }
  const file = new File(att.uri);
  if (!file.exists) throw new Error(translate(locale, 'attach.nativeMissing'));
  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error(translate(locale, 'attach.sharingUnavailable'));
  await Sharing.shareAsync(file.uri, {
    mimeType: att.mimeType || undefined,
    dialogTitle: att.name,
    UTI: sharingUti(att.mimeType),
  });
}

/** Elimina il file di un allegato. Per i link non fa nulla. */
export async function deleteAttachmentFile(att: Attachment): Promise<void> {
  if (att.kind !== 'file') return;
  if (Platform.OS === 'web') {
    const cached = objectUrlCache.get(att.id);
    if (cached) {
      URL.revokeObjectURL(cached);
      objectUrlCache.delete(att.id);
    }
    await idbDelete(att.id);
    return;
  }
  try {
    const file = new File(att.uri);
    if (file.exists) file.delete();
  } catch {
    // ignora: il file potrebbe essere già stato rimosso
  }
}

/** Legge il contenuto di un allegato come base64 (per il backup). null se il file manca. */
export async function readAttachmentBase64(att: Attachment, locale: Locale = 'it'): Promise<string | null> {
  if (att.kind !== 'file') return null;
  if (Platform.OS === 'web') {
    const blob = await idbGet(att.id, locale);
    return blob ? blobToBase64(blob, locale) : null;
  }
  const file = new File(att.uri);
  if (!file.exists) return null;
  return file.base64();
}

/** Ricrea un file da un backup e restituisce il nuovo uri. */
export async function restoreAttachmentFile(input: {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
}, locale: Locale = 'it'): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = base64ToBlob(input.base64, input.mimeType);
    await idbPut(input.id, blob, locale);
    return `${WEB_URI_PREFIX}${input.id}`;
  }
  const dir = nativeDir();
  const dest = new File(dir, `${input.id}_${safeFileName(input.name)}`);
  if (dest.exists) dest.delete();
  dest.create({ overwrite: true, intermediates: true });
  await dest.write(input.base64, { encoding: 'base64' });
  return dest.uri;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
