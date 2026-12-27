/**
 * Estrazione del testo da PDF con pdfjs-dist (gratuito, open source).
 * Funziona con i PDF che contengono testo; i PDF scansionati (solo immagini)
 * restituiscono stringa vuota e richiedono OCR (non incluso).
 */
export async function extractPdfText(data: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await loadingTask.promise;
    const pages: string[] = [];
    const maxPages = Math.min(doc.numPages, 10);
    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = '';
      for (const item of content.items) {
        const chunk = item as { str?: unknown; hasEOL?: unknown };
        if (typeof chunk.str === 'string') {
          text += chunk.str;
          text += chunk.hasEOL === true ? '\n' : ' ';
        }
      }
      const cleaned = text
        .replace(/[ \t]+\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      if (cleaned) pages.push(cleaned);
    }
    return pages.join('\n');
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}
