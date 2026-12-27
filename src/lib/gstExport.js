// Corrispettivi del mese per il commercialista: Excel e PDF con le stesse colonne
import { rgb } from 'pdf-lib';
import { open } from './turniPdf.js';
import { xlsx } from './xlsx.js';
import { VEN, LABEL, columns, sum, eur, dmy, monthDays, monthName, MONTHS } from './gst.js';

export const NOTE = 'Importi IVA compresa. Imponibile e IVA sono scorporati dal totale del mese; gli incassi "Con fattura" sono scorporati al 10%.';
function table(month, rows) {
  const cols = columns(rows), days = monthDays(month).map(d => ({ d, v: cols.map(c => Number(rows.find(r => r.day === d && r.venue === c.venue)?.[c.key] || 0)) }));
  return { cols, days, foot: [['Totale', 'total'], ['Imponibile', 'net'], ['IVA', 'tax']].map(([l, k]) => [l, cols.map(c => c[k])]) };
}
export function monthSheet(month, rows) {
  const { cols, days, foot } = table(month, rows), b = v => ({ b: v });
  return { name: monthName(month), widths: [13, ...cols.map(() => 13), 14], rows: [
    [b(`MAMA'S · Corrispettivi ${monthName(month)}`)], [NOTE], [],
    [b(''), ...cols.map(c => b(VEN[c.venue].name)), b('')], [b('Data'), ...cols.map(c => b(LABEL[c.key])), b('TOTALE')],
    ...days.map(({ d, v }) => [{ d }, ...v.map(x => x || null), sum(v) || null]),
    ...foot.map(([l, v]) => [b(l), ...v.map(b), b(sum(v))])] };
}
export const monthXlsx = (month, rows) => xlsx([monthSheet(month, rows)]);

export async function monthPdf(month, rows, warn) {
  const { cols, days, foot } = table(month, rows), title = `MAMA'S · Corrispettivi ${monthName(month)}`;
  const { doc, font, bold, safe } = await open(title), W = 841.89, H = 595.28, M = 28, page = doc.addPage([W, H]);
  const INK = rgb(0.1, 0.1, 0.09), MUTE = rgb(0.37, 0.35, 0.3), LINE = rgb(0.84, 0.81, 0.7), CW = Math.min(82, (W - 2 * M - 62) / (cols.length + 1));
  const text = (t, x, y, f = font, s = 9, color = INK) => page.drawText(safe(t), { x, y, size: s, font: f, color });
  const right = (t, i, y, f = font, s = 9, color) => text(t, M + 62 + (i + 1) * CW - f.widthOfTextAtSize(safe(t), s) - 4, y, f, s, color);
  let y = H - M - 14;
  text(title, M, y, bold, 15); if (warn) text(warn, M + bold.widthOfTextAtSize(safe(title), 15) + 14, y, bold, 10, rgb(0.66, 0.2, 0.1));
  y -= 16; text(NOTE, M, y, font, 8.5, MUTE); y -= 24;
  cols.forEach((c, i) => { right(VEN[c.venue].name, i, y + 10, bold, Math.min(8.5, CW / 9)); right(LABEL[c.key], i, y, font, 8.5); });
  text('Data', M, y, bold); right('TOTALE', cols.length, y, bold); y -= 5;
  const row = (l, v, f) => { page.drawLine({ start: { x: M, y }, end: { x: M + 62 + (cols.length + 1) * CW, y }, thickness: 0.5, color: LINE }); y -= 13; text(l, M, y + 3, f); v.forEach((x, i) => { if (x || f === bold) right(eur(x), i, y + 3, f); }); const t = sum(v); if (t || f === bold) right(eur(t), cols.length, y + 3, bold); };
  days.forEach(({ d, v }) => row(dmy(d), v, font));
  foot.forEach(([l, v]) => row(l, v, bold));
  return doc.save();
}

// Mini bilancio in Excel, un mese per colonna
export function balanceXlsx(title, b, missing) {
  const B = v => ({ b: v }), pct = n => b.sales ? Math.round(n / b.sales * 1000) / 10 : null, row = (name, x, f = v => v) => [f(name), ...x.cells.map(c => f(c || null)), f(x.total), pct(x.total)];
  return xlsx([{ name: 'Mini bilancio', widths: [44, ...b.months.map(() => 13), 14, 11], rows: [[B(`MAMA'S · Mini bilancio · ${title}`)], ['Senza IVA. Controllo di gestione: non sostituisce il bilancio del commercialista.'],
    ...missing.map(([t, l]) => [`PROVVISORIO: ${t}${l.length ? ` (${l.map(monthName).join(', ')})` : ''}`]), [],
    ['Voce', ...b.months.map(m => MONTHS[Number(m.slice(5)) - 1]), 'Totale', '% vendite'].map(B),
    ...b.groups.filter(g => g.total || g.key !== 'definire').flatMap(g => [row(g.acc ? `${g.acc} ${g.name}` : g.name, g, B), ...g.lines.filter(l => l.total).map(l => row(`    ${l.name}`, l))]), [],
    row('Totale ricavi', b.income, B), row('Totale costi', b.costs, B), row(b.profit.total < 0 ? 'Perdita' : 'Utile', b.profit, B)] }]);
}
