// Testo dei PDF letto nel browser: il file non esce dal computer di chi lo carica.
// Restituisce le pagine come righe di pezzi { x, x2, s }, dall'alto in basso e da sinistra a destra.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.min.mjs';

export async function pdfPages(bytes, worker = new URL('pdf.worker.js', document.baseURI).href) {
  GlobalWorkerOptions.workerSrc = worker;
  let doc;
  const task = getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try { doc = await task.promise; } catch (e) { throw new Error(/password/i.test(e.name + e.message) ? 'è protetto da una password' : 'non è un PDF leggibile'); }
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), { items } = await page.getTextContent(), rows = [];
    // si scarta il testo ruotato (scritte sui bordi del foglio)
    for (const i of items) if (i.str?.trim() && Math.abs(i.transform[1]) < 0.01 && i.transform[0] > 0) {
      const y = i.transform[5], x = i.transform[4], it = { x, x2: x + i.width, s: i.str.trim() };
      const r = rows.find(q => Math.abs(q.y - y) < 2.5); if (r) r.items.push(it); else rows.push({ y, items: [it] });
    }
    out.push(rows.sort((a, b) => b.y - a.y).map(r => r.items.sort((a, b) => a.x - b.x)));
    page.cleanup();
  }
  await task.destroy();
  if (!out.some(p => p.length)) throw new Error('è una scansione, senza testo da leggere: serve il PDF originale');
  return out;
}
