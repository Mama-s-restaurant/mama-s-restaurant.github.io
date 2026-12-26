// PDF della settimana (A4 orizzontale), per chi non entra nel portale. Si carica solo quando serve
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { VENUES, DAYS, ALLDAYS, GROUPS, groupOf, span, fmtH } from './turni.js';

const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
const INK = hex('#1B1B17'), MUTE = hex('#5E5A4C'), LINE = hex('#D6CFB2');
const W = 841.89, H = 595.28, M = 24, NAME = 96, COL = (W - 2 * M - NAME) / 7;

// documento con i caratteri pronti: safe toglie i segni che il font non ha, fit accorcia i testi lunghi
export async function open(title) {
  const doc = await PDFDocument.create(); doc.setTitle(title);
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const known = new Set(font.getCharacterSet());
  const safe = t => [...t.normalize('NFC')].map(c => known.has(c.codePointAt(0)) ? c : (c.normalize('NFD')[0].codePointAt(0) < 128 ? c.normalize('NFD')[0] : '?')).join('');
  const fit = (t, f, size, w) => { t = safe(t); if (f.widthOfTextAtSize(t, size) <= w) return t; while (t && f.widthOfTextAtSize(t + '…', size) > w) t = t.slice(0, -1); return t + '…'; };
  return { doc, font, bold, safe, fit };
}

// people: [{ name, g, days: { 1: [{ k, v, a, b }] } }] · dates: ['22/3', …] · note: scritta accanto al titolo
export async function turniPdf({ title, dates, note, people }) {
  const { doc, font, bold, safe, fit } = await open(title);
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
// Riepilogo mensile: una riga per dipendente, un simbolo per giorno, totali a destra
export async function mesePdf({ title, note, rows, days, warn }) {
  const { doc, font, bold, safe, fit } = await open(title);
  const NM = 112, CT = 38, D = 14.8, TOT = [['Ore da', 'contratto'], ['Giorni', 'lavorati'], ['Giorni di', 'riposo'], ['Giorni di', 'ferie'], ['Altre', 'assenze']];
  const x0 = M + NM + CT, x1 = x0 + 31 * D + 4, TW = (W - M - x1) / TOT.length, RH = 17;
  const BG = { R: hex('#E2DCC2'), F: hex('#9AD8F0'), M: hex('#F3B9A8'), P: hex('#FFE2B0'), A: hex('#F3B9A8') };
  let page, y;
  const text = (t, x, yy, f, size, color = INK) => page.drawText(t, { x, y: yy, size, font: f, color });
  const mid = (t, x, w, yy, f, size, color) => text(t, x + (w - f.widthOfTextAtSize(t, size)) / 2, yy, f, size, color);
  const newPage = () => {
    page = doc.addPage([W, H]); y = H - M - 14;
    text(safe(title), M, y, bold, 15);
    if (note) text(safe(note), M + bold.widthOfTextAtSize(safe(title), 15) + 14, y, bold, 10, hex('#A8341A'));
    y -= 17; text(safe('Ore da contratto: ore dei turni fino alle ore settimanali di contratto. Le eventuali ore extra NON sono comprese e vanno comunicate a parte.'), M, y, font, 9);
    y -= 13; text(safe('L lavoro · R riposo · F ferie · M malattia · P permesso · A altra assenza · C a chiamata, senza ore · casella vuota: nessun turno'), M, y, font, 9, MUTE);
    y -= 26; text('Dipendente', M, y, bold, 9); mid('Ore/sett.', M + NM - 4, CT, y, bold, 7.5);
    days.forEach((d, i) => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); mid('DLMMGVS'[w], x0 + i * D, D, y + 10, font, 7, MUTE); mid(String(Number(d.slice(8))), x0 + i * D, D, y, w ? font : bold, 8.5); });
    TOT.forEach(([a, b], i) => { mid(a, x1 + i * TW, TW, y + 9, bold, 7); mid(b, x1 + i * TW, TW, y, bold, 7); });
    y -= 6;
  };
  newPage();
  for (const r of rows) {
    if (y - RH < M + 14) newPage();
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINE });
    const b = y - 12;
    text(fit(r.name, bold, 9, NM - 6), M, b, bold, 9);
    mid(r.contract === null ? '-' : fmtH(r.contract), M + NM - 4, CT, b, font, 9);
    days.forEach((d, i) => { const c = r.codes[d]; if (!c) return; if (BG[c]) page.drawRectangle({ x: x0 + i * D + 0.5, y: y - RH + 1.5, width: D - 1, height: RH - 3, color: BG[c] }); mid(c, x0 + i * D, D, b, c === 'L' ? font : bold, 8.5); });
    [r.contract === null ? 'da indicare' : fmtH(r.hours), r.worked, r.rest, r.ferie, r.other].forEach((v, i) => mid(String(v), x1 + i * TW, TW, b, i ? font : bold, v === 'da indicare' ? 6 : 9));
    y -= RH;
  }
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINE });
  for (const w of warn || []) { if (y - 14 < M) newPage(); y -= 14; text(fit(w, font, 9, W - 2 * M), M, y, font, 9, hex('#A8341A')); }
  return doc.save();
}
export function download(bytes, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
