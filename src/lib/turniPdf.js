// PDF della settimana (A4 orizzontale), per chi non entra nel portale. Si carica solo quando serve
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { VENUES, DAYS, ALLDAYS, GROUPS, groupOf, span } from './turni.js';

const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
const INK = hex('#1B1B17'), MUTE = hex('#5E5A4C'), LINE = hex('#D6CFB2');
const W = 841.89, H = 595.28, M = 24, NAME = 96, COL = (W - 2 * M - NAME) / 7;

// people: [{ name, g, days: { 1: [{ k, v, a, b }] } }] · dates: ['22/3', …] · note: scritta accanto al titolo
export async function turniPdf({ title, dates, note, people }) {
  const doc = await PDFDocument.create(); doc.setTitle(title);
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const known = new Set(font.getCharacterSet());
  const safe = t => [...t.normalize('NFC')].map(c => known.has(c.codePointAt(0)) ? c : (c.normalize('NFD')[0].codePointAt(0) < 128 ? c.normalize('NFD')[0] : '?')).join('');
  const fit = (t, f, size, w) => { t = safe(t); if (f.widthOfTextAtSize(t, size) <= w) return t; while (t && f.widthOfTextAtSize(t + '…', size) > w) t = t.slice(0, -1); return t + '…'; };
  const groups = GROUPS.map(([g, l]) => [l, people.filter(p => groupOf(p.g) === g)]).filter(x => x[1].length);
  const lines = p => Math.max(1, ...ALLDAYS.map(d => p.days[d]?.length || 0));
  // si stringe un po' per stare in una pagina; se non basta si continua sulla successiva
  const need = groups.reduce((a, [, ps]) => a + 15 + ps.reduce((b, p) => b + lines(p) * 13 + 4, 0), 0);
  const z = Math.max(0.72, Math.min(1, (H - 2 * M - 62) / need)), fs = 8.5 * z, lh = 13 * z;
  let page, y;
  const text = (t, x, yy, f, size, color = INK) => page.drawText(t, { x, y: yy, size, font: f, color });
  const newPage = () => {
    page = doc.addPage([W, H]); y = H - M - 14;
    text(safe(title), M, y, bold, 15);
    if (note) text(safe(note), M + bold.widthOfTextAtSize(safe(title), 15) + 14, y, bold, 10, hex('#A8341A'));
    let x = W - M; for (const v of Object.values(VENUES).reverse()) { const w = font.widthOfTextAtSize(v.name, 8.5) + 12; x -= w + 5; page.drawRectangle({ x, y: y - 4, width: w, height: 15, color: hex(v.bg) }); text(v.name, x + 6, y, font, 8.5, hex(v.fg)); }
    y -= 26;
    DAYS.forEach((d, i) => text(`${d} ${dates[i]}`, M + NAME + i * COL + 4, y, bold, 9.5));
    y -= 6;
  };
  newPage();
  for (const [label, ps] of groups) {
    const h0 = 15 * z; if (y - h0 - lines(ps[0]) * lh - 4 < M) newPage();
    y -= h0; text(label, M, y + 4 * z, bold, 8.5 * z, MUTE);
    for (const p of ps) {
      const h = lines(p) * lh + 4 * z; if (y - h < M) newPage();
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINE });
      text(fit(p.name, bold, fs + 0.5, NAME - 6), M, y - lh + 3.5 * z, bold, fs + 0.5);
      for (const d of ALLDAYS) (p.days[d] || []).forEach((s, i) => {
        const x = M + NAME + (d - 1) * COL, top = y - 2 * z - i * lh, v = VENUES[s.v];
        if (s.k === 'work') {
          page.drawRectangle({ x: x + 1, y: top - lh + 1, width: COL - 3, height: lh - 1, color: hex(v.bg) });
          const t = span(s.a, s.b); text(t, x + 4, top - lh + 4 * z, bold, fs, hex(v.fg));
          const off = bold.widthOfTextAtSize(t, fs) + 8; text(fit(v.name, font, fs - 1.5, COL - off - 4), x + off, top - lh + 4 * z, font, fs - 1.5, hex(v.fg));
        } else text({ rest: 'Riposo', oncall: 'A chiamata' }[s.k] || 'Assente', x + 4, top - lh + 4 * z, font, fs, MUTE);
      });
      y -= h;
    }
  }
  return doc.save();
}
export function download(bytes, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
