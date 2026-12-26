/**
 * Genera le icone dell'app (PNG) a partire da SVG, con sharp.
 * Uso: node scripts/generate-icons.mjs   (da rieseguire solo se cambia il design)
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'app', 'assets', 'images');
mkdirSync(outDir, { recursive: true });

const BRAND = { primary: '#D9552F', primaryDark: '#B83D1C', cream: '#FFF4E3', ink: '#1E2A30', bg: '#F6F1E7' };

/** Ago della bussola centrato in (cx, cy), scala s (1 = icona 1024). */
function needle(cx, cy, s, north = '#C9481F', south = BRAND.ink) {
  return `
    <g transform="translate(${cx} ${cy}) scale(${s}) rotate(35)">
      <path d="M 0 -228 L 78 0 L 0 -42 L -78 0 Z" fill="${north}" stroke="#7A2710" stroke-opacity="0.25" stroke-width="6" stroke-linejoin="round"/>
      <path d="M 0 228 L 78 0 L 0 42 L -78 0 Z" fill="${south}"/>
      <circle cx="0" cy="0" r="34" fill="${BRAND.cream}" stroke="${north}" stroke-width="16"/>
    </g>`;
}

function ticks(cx, cy, r1, r2) {
  const positions = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  return positions
    .map(
      ([dx, dy]) =>
        `<line x1="${cx + dx * r1}" y1="${cy + dy * r1}" x2="${cx + dx * r2}" y2="${cy + dy * r2}" />`,
    )
    .join('');
}

/** Icona quadrata piena (icona app iOS/Android legacy, splash, favicon). */
function squareIconSvg({ rounded = true } = {}) {
  const radius = rounded ? 230 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E2653A"/>
      <stop offset="1" stop-color="#B23A1B"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.22" cy="0.16" r="0.95">
      <stop offset="0" stop-color="#FFC08F" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFC08F" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" rx="${radius}" fill="url(#bg)"/>
  <rect width="1024" height="1024" rx="${radius}" fill="url(#glow)"/>
  <path d="M 150 760 C 330 590, 640 840, 880 440" fill="none" stroke="#FFF3E4" stroke-opacity="0.26" stroke-width="22" stroke-linecap="round" stroke-dasharray="2 46"/>
  <circle cx="512" cy="520" r="272" fill="#FFF6E8"/>
  <circle cx="512" cy="520" r="272" fill="none" stroke="#7A2710" stroke-opacity="0.14" stroke-width="10"/>
  <g stroke="#1E2A30" stroke-opacity="0.32" stroke-width="12" stroke-linecap="round">
    ${ticks(512, 520, 200, 232)}
  </g>
  ${needle(512, 520, 1)}
</svg>`;
}

/** Primo piano per adaptive icon Android: trasparente, marchio entro la safe zone. */
function adaptiveForegroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <circle cx="512" cy="512" r="284" fill="#D9552F"/>
  <circle cx="512" cy="512" r="248" fill="#FFF6E8"/>
  <circle cx="512" cy="512" r="248" fill="none" stroke="#7A2710" stroke-opacity="0.14" stroke-width="9"/>
  <g stroke="#1E2A30" stroke-opacity="0.32" stroke-width="11" stroke-linecap="round">
    ${ticks(512, 512, 180, 210)}
  </g>
  ${needle(512, 512, 0.9)}
</svg>`;
}

function adaptiveMonochromeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <circle cx="512" cy="512" r="260" fill="none" stroke="#000000" stroke-width="46"/>
  <g transform="translate(512 512) scale(0.86) rotate(35)">
    <path d="M 0 -228 L 78 0 L 0 -42 L -78 0 Z" fill="#000000"/>
    <path d="M 0 228 L 78 0 L 0 42 L -78 0 Z" fill="#000000"/>
  </g>
</svg>`;
}

function adaptiveBackgroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FBF6EC"/>
      <stop offset="1" stop-color="#EFE5D3"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="392" fill="none" stroke="#D9552F" stroke-opacity="0.10" stroke-width="26" stroke-dasharray="4 44" stroke-linecap="round"/>
</svg>`;
}

async function render(svg, size, file, { opaque = false } = {}) {
  let pipeline = sharp(Buffer.from(svg)).resize(size, size);
  if (opaque) pipeline = pipeline.flatten({ background: BRAND.bg });
  await pipeline.png().toFile(resolve(outDir, file));
  console.log(`✓ ${file} (${size}×${size})`);
}

// Icona principale (iOS e store), splash, favicon.
const square = squareIconSvg({ rounded: true });
await render(square, 1024, 'icon.png');
await render(square, 1024, 'splash-icon.png');
await render(square, 64, 'favicon.png');
// Icone Android adattive.
await render(adaptiveForegroundSvg(), 1024, 'android-icon-foreground.png');
await render(adaptiveBackgroundSvg(), 1024, 'android-icon-background.png', { opaque: true });
await render(adaptiveMonochromeSvg(), 1024, 'android-icon-monochrome.png');
console.log('Icone aggiornate in', outDir);
