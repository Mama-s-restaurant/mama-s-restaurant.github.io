// Mini bilancio: le stesse voci della situazione contabile del commercialista (i numeri sono i suoi conti).
// Incassi, fatture e paghe si compilano da soli; il resto si scrive a mano, mese per mese.
import { VEN, sum, columns } from './gst.js';

const V = ['rest', 'river', 'pool', 'bar_rest', 'market'];
export const GROUPS = [
  { key: 'vendite', acc: '600', name: 'Ricavi delle vendite', side: 1, lines: [...V.map(v => ({ key: 'v_' + v, name: `Corrispettivi ${VEN[v].name}`, venue: v, src: 'dai corrispettivi, senza IVA' })), { key: 'prestazioni', name: 'Ricavi per prestazioni', hint: 'Fatture a clienti non comprese nei corrispettivi, senza IVA' }] },
  { key: 'altri_ricavi', acc: '640', name: 'Altri ricavi e proventi', side: 1, lines: [{ key: 'altri_ricavi', name: 'Rimborsi, premi dei fornitori, altro' }] },
  { key: 'materie', acc: '680', name: 'Materie prime e merci', lines: [{ key: 'merci', name: 'Acquisti di merci', cats: ['cibo', 'bevande', 'market'] }, { key: 'consumo', name: 'Materiali di consumo e pulizia', cats: ['consumo'] }, { key: 'beni', name: 'Piccole attrezzature, cancelleria, divise', cats: ['attrezzature'], hint: 'I beni oltre 516 € di solito diventano ammortamenti: chiedi al commercialista' }] },
  { key: 'servizi', acc: '690', name: 'Servizi', lines: [{ key: 'utenze', name: 'Energia, gas, acqua, internet', cats: ['utenze'] }, { key: 'manutenzioni', name: 'Manutenzioni e riparazioni', cats: ['manutenzione'] }, { key: 'consulenze', name: 'Contabilità, paghe e consulenze', cats: ['servizi'] }, { key: 'assicurazioni', name: 'Assicurazioni', cats: ['assicurazioni'] }, { key: 'commissioni', name: 'Banca e commissioni carte', cats: ['commissioni'] }, { key: 'sicurezza', name: 'Sicurezza e visite mediche', cats: ['sicurezza'] }, { key: 'amm', name: 'Compensi amministratori', pay: 'amm' }, { key: 'amm_inps', name: 'Contributi amministratori', pay: 'amm_inps' }, { key: 'mance', name: 'Mance ai dipendenti', pay: 'tips', hint: 'Contate una volta sola, dalle buste paga: non sono nel costo del personale' }, { key: 'altri_servizi', name: 'Viaggi e altri servizi' }] },
  { key: 'affitti', acc: '700', name: 'Godimento beni di terzi', lines: [{ key: 'affitti', name: 'Affitti e noleggi', cats: ['affitto'] }] },
  { key: 'personale', acc: '710', name: 'Personale', lines: [{ key: 'retribuzioni', name: 'Retribuzioni lorde', pay: 'gross' }, { key: 'inps', name: 'Contributi INPS', pay: 'inps' }, { key: 'enti', name: 'Enti bilaterali', pay: 'bodies' }, { key: 'tfr', name: 'TFR', pay: 'tfr' }, { key: 'inail', name: 'INAIL', pay: 'inail', hint: 'Non è nei documenti paga: si scrive in Dipendenti' }] },
  { key: 'ammortamenti', acc: '720', name: 'Ammortamenti', lines: [{ key: 'ammortamenti', name: 'Ammortamenti', hint: 'Li calcola il commercialista' }] },
  { key: 'rimanenze', acc: '730', name: 'Variazione delle rimanenze', lines: [{ key: 'rimanenze', name: 'Magazzino iniziale meno finale', hint: 'Se a fine periodo hai più merce che all\'inizio, scrivi la differenza con il meno' }] },
  { key: 'oneri', acc: '760', name: 'Oneri diversi di gestione', lines: [{ key: 'tasse', name: 'Imposte, tasse e rifiuti', cats: ['tasse'] }, { key: 'altri_oneri', name: 'Abbonamenti, multe, altri costi', cats: ['altro'] }] },
  { key: 'finanziari', acc: '850', name: 'Interessi e oneri finanziari', lines: [{ key: 'interessi', name: 'Interessi e spese finanziarie' }] },
  { key: 'definire', acc: '', name: 'Fatture da classificare', lines: [{ key: 'definire', name: 'Fatture senza categoria', cats: ['da_definire'], hint: 'Scegli la categoria in Fatture: andranno nella voce giusta' }] },
];
export const LINES = GROUPS.flatMap(g => g.lines);

const auto = (l, m, d) => l.venue ? sum(columns(d.takings.filter(t => t.venue === l.venue && t.day.startsWith(m))), c => c.net)
  : l.cats ? sum(d.invoices.filter(i => i.doc_date.startsWith(m) && l.cats.includes(i.category)), i => i.taxable)
  : l.pay ? Number(d.payroll.find(p => p.month === m)?.[l.pay] || 0) : 0;
export const cellOf = (l, m, d) => ({ auto: auto(l, m, d), hand: Number(d.entries.find(e => e.month === m && e.item === l.key)?.amount || 0) });
export const monthsOf = (year, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${year}-${String(from + i).padStart(2, '0')}`);

// d: { takings, invoices, payroll, entries } · months: ['2027-04', …]
export function balance(months, d) {
  const groups = GROUPS.map(g => {
    const lines = g.lines.map(l => { const c = months.map(m => cellOf(l, m, d)); return { ...l, cells: c.map(x => sum([x.auto, x.hand])), auto: sum(c, x => x.auto), hand: sum(c, x => x.hand), total: sum(c.flatMap(x => [x.auto, x.hand])) }; });
    return { ...g, lines, cells: months.map((_, i) => sum(lines, l => l.cells[i])), total: sum(lines, l => l.total) };
  });
  const side = s => groups.filter(g => !!g.side === s), tot = s => ({ total: sum(side(s), g => g.total), cells: months.map((_, i) => sum(side(s), g => g.cells[i])) });
  const income = tot(true), costs = tot(false), sales = groups[0].total, by = Object.fromEntries(groups.map(g => [g.key, g.total]));
  return { months, groups, income, costs, sales, by, profit: { total: sum([income.total, -costs.total]), cells: months.map((_, i) => sum([income.cells[i], -costs.cells[i]])) } };
}
// cosa manca perché il risultato sia credibile
export function gaps(months, d, current) {
  const open = months.filter(m => d.takings.some(t => t.day.startsWith(m) && !t.closed)), pay = m => d.payroll.find(p => p.month === m), out = [];
  const noPay = open.filter(m => !pay(m)), noInps = months.filter(m => pay(m)?.gross > 0 && !Number(pay(m).inps)), est = months.filter(m => pay(m)?.tfr_est), noInail = months.filter(m => pay(m)?.gross > 0 && !Number(pay(m).inail)), noInv = open.filter(m => !d.invoices.some(i => i.doc_date.startsWith(m))), todo = d.invoices.filter(i => i.category === 'da_definire' && months.includes(i.doc_date.slice(0, 7))).length;
  if (noPay.length) out.push(['Mancano le paghe', noPay, '#dipendenti']);
  if (noInv.length) out.push(['Nessuna fattura caricata', noInv, '#fatture']);
  if (noInps.length) out.push(['Mancano i contributi dell\'azienda (Riepilogo paghe)', noInps, '#dipendenti']);
  if (todo) out.push([todo === 1 ? '1 fattura da classificare' : `${todo} fatture da classificare`, [], '#fatture']);
  if (noInail.length) out.push(['Manca l\'INAIL', noInail, '#dipendenti']);
  if (est.length) out.push(['TFR stimato', est, '#dipendenti']);
  if (months.includes(current)) out.push(['Il mese in corso non è finito', [], '']);
  return out;
}
