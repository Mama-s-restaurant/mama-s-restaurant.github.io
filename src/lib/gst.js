// Conti dell'area Gestione: solo calcoli, niente pagina e niente database
export const VEN = {
  rest: { name: 'Restaurant', full: "Mama's Restaurant", bg: '#7FA73D', fg: '#000', rates: ['iva10'] },
  river: { name: 'River', full: "Mama's River", bg: '#276235', fg: '#ECE7D1', rates: ['iva10'] },
  pool: { name: 'Pool Bar', full: "Mama's Pool Bar", bg: '#45877F', fg: '#fff', rates: ['iva10'] },
  bar_rest: { name: 'Bar e Ristorante', full: 'Bar e Ristorante', bg: '#7FA73D', fg: '#000', rates: ['iva10'] },
  market: { name: 'Market', full: "Mama's Market", bg: '#B3C43E', fg: '#000', rates: ['iva4', 'iva5', 'iva10', 'iva22'] },
};
export const VEN_COST = { rest: 'Restaurant', river: 'River', pool: 'Pool Bar', market: 'Market', comune: 'Comune a tutti' };
export const KEYS = ['iva4', 'iva5', 'iva10', 'iva22', 'invoiced'];
export const LABEL = { iva4: 'IVA 4%', iva5: 'IVA 5%', iva10: 'IVA 10%', iva22: 'IVA 22%', invoiced: 'Con fattura' };
export const RATE = { iva4: 4, iva5: 5, iva10: 10, iva22: 22, invoiced: 10 }; // incassi con fattura: scorporati al 10%, come nel foglio 2026
export const CATS = { cibo: 'Cibo', bevande: 'Bevande e vino', market: 'Merce del Market', consumo: 'Materiali di consumo', attrezzature: 'Attrezzature', manutenzione: 'Manutenzioni', utenze: 'Utenze', servizi: 'Contabilità, paghe e consulenze', assicurazioni: 'Assicurazioni', commissioni: 'Banca e commissioni carte', sicurezza: 'Sicurezza e visite mediche', affitto: 'Affitti', tasse: 'Imposte e tasse', altro: 'Altro', da_definire: 'Da definire' };
export const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const METHOD = { MP01: 'Contanti', MP02: 'Assegno', MP03: 'Assegno circolare', MP05: 'Bonifico', MP08: 'Carta', MP09: 'RID', MP10: 'RID', MP11: 'RID', MP12: 'RiBa', MP13: 'MAV', MP15: 'Giroconto', MP16: 'Domiciliazione bancaria', MP17: 'Domiciliazione postale', MP18: 'Bollettino postale', MP19: 'SEPA', MP20: 'SEPA', MP21: 'SEPA', MP23: 'PagoPA' };
export const AUTO = ['MP09', 'MP10', 'MP11', 'MP12', 'MP16', 'MP17', 'MP19', 'MP20', 'MP21']; // li incassa il fornitore tramite banca
export const DOC = { TD01: 'Fattura', TD02: 'Acconto', TD03: 'Acconto parcella', TD04: 'Nota di credito', TD05: 'Nota di debito', TD06: 'Parcella', TD07: 'Fattura semplificata', TD08: 'Nota di credito', TD24: 'Fattura differita', TD25: 'Fattura differita', ALTRO: 'Altro costo' };

const c = n => Math.round(Number(n || 0) * 100);
export const sum = (list, f = x => x) => list.reduce((a, x) => a + c(f(x)), 0) / 100;
export const gross = r => sum(KEYS, k => r[k]);
export const net = (amount, rate) => c(Number(amount) / (1 + rate / 100)) / 100;
// i locali da compilare in un giorno: fino al 2026 bar e ristorante erano un incasso unico
export const venuesOn = day => day < '2027-01-01' ? ['bar_rest', 'market'] : ['rest', 'river', 'pool', 'market'];

// "1.234,56" · "1234,5" · "1234.56" · "€ 12" -> numero; vuoto -> 0; non valido -> null
export function num(t) {
  t = String(t ?? '').replace(/[€\s']/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? c(t) / 100 : null;
}
export const eur = (n, d = 2) => new Intl.NumberFormat('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).format(Number(n || 0));
export const inp = n => Number(n) ? String(Number(n).toFixed(2)).replace('.', ',') : '';
export const dmy = iso => iso ? iso.split('-').reverse().join('/') : '';

export const monthDays = m => { const [y, mm] = m.split('-').map(Number); return Array.from({ length: new Date(Date.UTC(y, mm, 0)).getUTCDate() }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`); };
export const monthName = m => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

// colonne usate in un periodo (locale + aliquota), con totale, imponibile e IVA scorporati sul totale
export function columns(rows) {
  const out = [];
  for (const v of ['rest', 'river', 'pool', 'bar_rest', 'market']) for (const k of KEYS) {
    const mine = rows.filter(r => r.venue === v), total = sum(mine, r => r[k]);
    if (!mine.some(r => Number(r[k]))) continue;
    const n = net(total, RATE[k]);
    out.push({ venue: v, key: k, total, net: n, tax: sum([total, -n]) });
  }
  return out;
}
// giorni senza nemmeno un incasso, dal primo giorno inserito dell'anno fino a ieri (o a fine stagione)
export function missingDays(rows, year, today, seasonEnd, addDays) {
  const days = new Set(rows.filter(r => r.day.startsWith(year)).map(r => r.day));
  if (!days.size) return [];
  const sorted = [...days].sort(), yesterday = addDays(today, -1);
  const end = [yesterday, seasonEnd?.startsWith(year) ? seasonEnd : sorted.at(-1)].sort()[0], out = [];
  for (let d = sorted[0]; d <= end; d = addDays(d, 1)) if (!days.has(d)) out.push(d);
  return out;
}
// confronto alla pari: l'anno prima si conta solo fino allo stesso giorno dell'ultimo inserito
export function compare(rows, year, filter = () => true) {
  const prev = String(year - 1), cur = rows.filter(r => r.day.startsWith(year) && filter(r)), last = rows.filter(r => r.day.startsWith(year)).map(r => r.day).sort().at(-1);
  const now = sum(cur, gross), before = last ? sum(rows.filter(r => r.day.startsWith(prev) && r.day.slice(5) <= last.slice(5) && filter(r)), gross) : 0;
  return { now, before, last, pct: before ? (now - before) / before * 100 : null };
}
