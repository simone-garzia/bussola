import type { Locale } from '@bussola/core';

/**
 * OCR gratuito e locale sul server (tesseract.js): estrae il testo da foto e screenshot
 * di biglietti, prenotazioni e documenti. Il modello linguistico viene scaricato
 * una volta sola e messo in cache dal worker; per non tenere RAM occupata su hosting
 * piccoli il worker viene creato e chiuso a ogni richiesta.
 */
export async function recognizeImageText(data: Uint8Array, locale: Locale = 'it'): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const lang = locale === 'en' ? 'eng' : 'ita';
  const worker = await createWorker(lang);
  try {
    const input = Buffer.from(data) as unknown as Parameters<typeof worker.recognize>[0];
    const result = await worker.recognize(input);
    const text = String((result.data as { text?: unknown } | undefined)?.text ?? '');
    return text
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}
