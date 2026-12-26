import { sanitizeTrips, type Attachment, type Locale, type Trip } from '@bussola/core';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { readAttachmentBase64, restoreAttachmentFile } from './attachments';
import { translate } from './i18n';

export const BACKUP_APP_ID = 'bussola';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  trips: Trip[];
  /** Contenuto binario degli allegati, indicizzato per id allegato. */
  files: Record<string, { name: string; mimeType: string; base64: string }>;
}

export interface BackupSummary {
  fileName: string;
  missingFiles: number;
  bytes: number;
}

export interface ImportedBackup {
  trips: Trip[];
  missingFiles: number;
  exportedAt: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Costruisce il backup completo (viaggi + allegati in base64). */
export async function buildBackup(trips: Trip[], locale: Locale = 'it'): Promise<{ backup: BackupFile; missingFiles: number }> {
  const files: BackupFile['files'] = {};
  let missingFiles = 0;
  for (const trip of trips) {
    for (const section of trip.sections) {
      for (const item of section.items) {
        for (const att of item.attachments) {
          if (att.kind !== 'file') continue;
          try {
            const base64 = await readAttachmentBase64(att, locale);
            if (!base64) {
              missingFiles += 1;
              continue;
            }
            files[att.id] = { name: att.name, mimeType: att.mimeType, base64 };
          } catch {
            missingFiles += 1;
          }
        }
      }
    }
  }
  return {
    backup: {
      app: BACKUP_APP_ID,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      trips,
      files,
    },
    missingFiles,
  };
}

function timestampForFile(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/** Esporta il backup: download sul web, condivisione di sistema su iOS/Android. */
export async function exportBackup(trips: Trip[], locale: Locale = 'it'): Promise<BackupSummary> {
  const { backup, missingFiles } = await buildBackup(trips, locale);
  const json = JSON.stringify(backup);
  const fileName = `bussola-backup-${timestampForFile(new Date())}.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
    return { fileName, missingFiles, bytes: blob.size };
  }

  const dir = new Directory(Paths.cache, 'bussola-backup');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, fileName);
  if (file.exists) file.delete();
  file.create({ intermediates: true, overwrite: true });
  await file.write(json);
  const sharingAvailable = await Sharing.isAvailableAsync();
  if (sharingAvailable) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Esporta backup Bussola',
      UTI: 'public.json',
    });
  }
  return { fileName, missingFiles, bytes: json.length };
}

async function readPickedText(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (Platform.OS === 'web') {
    if (asset.file) return asset.file.text();
    const response = await fetch(asset.uri);
    return response.text();
  }
  return new File(asset.uri).text();
}

/**
 * Lascia scegliere un file di backup, lo valida e ricrea gli allegati.
 * Restituisce null se l'utente annulla la scelta.
 */
export async function importBackupFromFile(locale: Locale = 'it'): Promise<ImportedBackup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;

  let text: string;
  try {
    text = await readPickedText(result.assets[0]);
  } catch {
    throw new Error(translate(locale, 'backup.readFail'));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(translate(locale, 'backup.invalidJson'));
  }
  if (!isRecord(parsed) || parsed.app !== BACKUP_APP_ID) {
    throw new Error(translate(locale, 'backup.notBussola'));
  }
  if (parsed.version !== BACKUP_VERSION) {
    throw new Error(translate(locale, 'backup.unsupportedVersion'));
  }
  if (!Array.isArray(parsed.trips)) {
    throw new Error(translate(locale, 'backup.noTrips'));
  }

  const trips = sanitizeTrips(parsed.trips);
  if (parsed.trips.length > 0 && trips.length === 0) {
    throw new Error(translate(locale, 'backup.noValidTrips'));
  }

  const rawFiles = isRecord(parsed.files) ? parsed.files : {};
  let missingFiles = 0;

  for (const trip of trips) {
    for (const section of trip.sections) {
      for (const item of section.items) {
        const kept: Attachment[] = [];
        for (const att of item.attachments) {
          if (att.kind === 'link') {
            kept.push(att);
            continue;
          }
          const entry = rawFiles[att.id];
          const base64 = isRecord(entry) && typeof entry.base64 === 'string' ? entry.base64 : null;
          if (!base64) {
            missingFiles += 1;
            continue;
          }
          try {
            const uri = await restoreAttachmentFile(
              {
                id: att.id,
                name: att.name,
                mimeType: att.mimeType,
                base64,
              },
              locale,
            );
            kept.push({ ...att, uri });
          } catch {
            missingFiles += 1;
          }
        }
        item.attachments = kept;
      }
    }
  }

  return {
    trips,
    missingFiles,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
  };
}
