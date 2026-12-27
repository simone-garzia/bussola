/**
 * Genera le icone PWA in app/public a partire dall'icona dell'app (app/assets/images/icon.png):
 * apple-touch-icon 180, icone 192/512, maskable 512. Servono per «Aggiungi alla schermata Home»
 * su iPhone/iPad e per il manifest web.
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'app', 'assets', 'images', 'icon.png');
const out = resolve(root, 'app', 'public');
mkdirSync(out, { recursive: true });

const CREAM = '#F6F1E7';
const TEAL = '#0E5C66';

const flat = (size, file) =>
  sharp(src)
    .resize(size, size, { fit: 'cover' })
    .flatten({ background: CREAM })
    .png({ compressionLevel: 9 })
    .toFile(resolve(out, file));

await flat(180, 'apple-touch-icon.png');
await flat(192, 'icon-192.png');
await flat(512, 'icon-512.png');

// Maskable: icona ridotta all'80% e centrata su sfondo del marchio (zona sicura per i ritagli iOS/Android).
const inner = await sharp(src).resize(400, 400, { fit: 'cover' }).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: TEAL } })
  .composite([{ input: inner, top: 56, left: 56 }])
  .png({ compressionLevel: 9 })
  .toFile(resolve(out, 'icon-maskable-512.png'));

console.log('Icone web generate in app/public: apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png');
