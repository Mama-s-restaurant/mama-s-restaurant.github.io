// RiBa: legge le "Disposizioni pagate" della banca e le abbina alle scadenze delle fatture.
import { num, sum, eur } from './gst.js';
import { line } from './pdfLine.js';

const iso = s => s.split('/').reverse().join('-');
export function readRiba(pages) {
  const rows = pages.flat(), out = []; let total = null, count = null, fee = 0, cur = null;
  if (!/disposizioni pagate|NUM\. EFFETTO/i.test(rows.map(line).join('\n'))) throw new Error('non è il documento «Portafoglio – Disposizioni pagate» della banca');
  for (const r of rows) {
    const t = line(r); let m;
    if ((m = /^\d\d\/\d\d\/\d{4} ([\d.]+,\d\d) TOTALE ADDEBITO/.exec(t))) { total = sum([total || 0, num(m[1])]); cur = null; continue; }
    if ((m = /([\d.,]+) Commissioni per n\. 0*(\d+) effetti/.exec(t))) { fee = sum([fee, num(m[1])]); count = (count || 0) + Number(m[2]); cur = null; continue; }
    if ((m = /^(\d\d\/\d\d\/\d{4}) (\d\d\/\d\d\/\d{4}) (\d{8,}) ([\d.]+,\d\d)(?: |$)/.exec(t))) { cur = { paid_on: iso(m[1]), due: iso(m[2]), effect: m[3], amount: num(m[4]), payee: '', cause: '', bank: '', ref: '' }; out.push(cur); }
    if (!cur) continue;
    if ((m = /Benef:\s*(.*)/.exec(t))) cur.payee = m[1]; else if ((m = /Caus:\s*(.*)/.exec(t))) cur.cause = m[1]; else if ((m = /A mezzo:\s*(.*)/.exec(t))) cur.bank = m[1]; else if ((m = /Rif\.:\s*(.*)/.exec(t))) cur.ref = m[1];
  }
  if (!out.length) throw new Error('non trovo nessun pagamento');
  const s = sum(out, x => x.amount);
  if (total === null) throw new Error('manca il totale dell\'addebito: serve il documento completo');
  if (Math.abs(s - total) > 0.005 || (count !== null && count !== out.length)) throw new Error(`i conti non tornano: ho letto ${out.length} pagamenti per € ${eur(s)}, il documento dice ${count ?? '?'} per € ${eur(total)}`);
  return { list: out, total, fee };
}

// ---- nomi: "FORNITORE ESEMPIO SRLVIA ROMA 1" deve somigliare a "Fornitore Esempio S.r.l."
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const FORMS = /\b(S ?R ?L ?S?|S ?P ?A|S ?N ?C|S ?A ?S|S ?S|SOCIETA|A RESPONSABILITA LIMITATA|PER AZIONI|SEMPLIFICATA|SOCIO UNICO|UNIPERSONALE|SOC|COOP|GMBH|AG|DITTA|DI|DEL|DELLA|E|C|A|IL|LA)\b/g;
const words = s => plain(s).replace(/[^A-Z0-9]+/g, ' ').replace(FORMS, ' ').split(' ').filter(Boolean);
export function sameName(payee, supplier) { // 2 = nome intero, 1 = solo la parola più riconoscibile, 0 = diverso
  const w = words(supplier); if (!w.length) return 0;
  const p = plain(payee).replace(/[^A-Z0-9]/g, ''), full = w.join(''), flat = words(payee).join('');
  if (full.length >= 4 && (p.startsWith(full) || flat.startsWith(full) || (flat.length >= 5 && full.startsWith(flat)))) return 2;
  return w[0].length >= 4 && words(payee)[0] === w[0] ? 1 : 0;
}
// ---- numeri di fattura citati nella causale, tolte le date
export function cites(cause, number) {
  const c = plain(cause), clean = c.replace(/\b\d{1,2}[./-]\d{1,2}[./-](20)?\d{2}(?!\d)/g, ' ').replace(/\b20\d\d-\d\d-\d\d\b/g, ' '), strip = s => s.replace(/^0+/, '');
  const parts = (plain(number).match(/\d+/g) || []).map(strip).filter(Boolean), main = parts.filter(x => !/^(20)?2\d$/.test(x) || parts.length === 1).sort((a, b) => b.length - a.length)[0] || parts[0]; // "123/26": conta il 123
  if (!main) return false;
  if ((clean.match(/\d+/g) || []).map(strip).includes(main)) return true;
  return main.length >= 5 && c.replace(/[^0-9 ]/g, ' ').split(' ').some(x => x.includes(main)); // date e numeri attaccati
}

// ---- gruppi di scadenze che insieme danno l'importo; importi in centesimi
function combos(items, target, max = 6, limit = 3) {
  const found = []; let steps = 0;
  const go = (i, left, pick) => {
    if (found.length >= limit || ++steps > 60000) return;
    if (!left && pick.length) { found.push(pick); return; }
    if (i >= items.length || pick.length >= max) return;
    go(i + 1, left - items[i].c, [...pick, items[i]]); go(i + 1, left, pick);
  };
  go(0, target, []); return found;
}
const gap = (a, b) => a && b ? Math.abs(Date.parse(a) - Date.parse(b)) / 864e5 : 999;

// Per ogni RiBa ancora da abbinare: { riba, dues: [id], level: 'sicura'|'controllare'|'nessuna', why }
// dues: scadenze non legate ad altre RiBa, con supplier_id, number e name; known: beneficiario -> fornitore già confermato in passato
export function matchAll(ribas, dues, known = {}) {
  const used = new Set(), out = new Map();
  const pool = r => { // il fornitore: quello confermato in passato, altrimenti il nome più somigliante
    const free = dues.filter(d => !used.has(d.id) && (!d.paid_on || gap(d.paid_on, r.paid_on) <= 15)), k = known[r.payee];
    const lev = d => k ? (d.supplier_id === k ? 2 : 0) : sameName(r.payee, d.name), best = Math.max(0, ...free.map(lev));
    const mine = best ? free.filter(d => lev(d) === best) : [], ids = new Set(mine.map(d => d.supplier_id));
    return { free, mine, strong: best === 2 && ids.size === 1 };
  };
  const cents = d => ({ ...d, c: Math.round(d.amount * 100) }), set = (r, l, level, why) => { l.forEach(d => used.add(d.id)); out.set(r, { riba: r, dues: l.map(d => d.id), level, why }); };
  const near = r => (a, b) => gap(a.due, r.due) - gap(b.due, r.due);
  // 1. il numero di fattura è scritto nella causale e l'importo torna al centesimo
  for (const r of ribas) {
    const { mine, strong } = pool(r), t = Math.round(r.amount * 100), cited = mine.filter(d => cites(r.cause, d.number)).map(cents).sort(near(r));
    if (!cited.length) continue;
    const all = cited.reduce((a, d) => a + d.c, 0) === t ? [cited] : combos(cited.slice(0, 16), t);
    if (all.length) set(r, all[0], strong && (all.length === 1 || gap(all[0][0].due, r.due) <= 7) ? 'sicura' : 'controllare', all[0].length > 1 ? 'Numeri delle fatture, fornitore e importo tornano' : 'Numero della fattura, fornitore e importo tornano');
  }
  // 2. stesso fornitore e una sola scadenza con quell'importo e quella data
  for (const r of ribas) if (!out.has(r)) {
    const { mine, strong } = pool(r), t = Math.round(r.amount * 100), one = mine.map(cents).filter(d => d.c === t).sort(near(r));
    if (one.length) set(r, [one[0]], strong && gap(one[0].due, r.due) <= 5 && (one.length === 1 || gap(one[1].due, r.due) > 20) ? 'sicura' : 'controllare', gap(one[0].due, r.due) <= 5 ? 'Fornitore, importo e scadenza tornano' : 'Fornitore e importo tornano, la scadenza no');
  }
  // 3. più fatture che insieme danno l'importo, anche con note di credito: sempre da controllare
  for (const r of ribas) if (!out.has(r)) {
    const { mine } = pool(r), t = Math.round(r.amount * 100), c = mine.map(cents).filter(d => gap(d.due, r.due) <= 45 || cites(r.cause, d.number) || d.c < 0 || !d.due).sort((a, b) => cites(r.cause, b.number) - cites(r.cause, a.number) || near(r)(a, b)).slice(0, 18), f = combos(c, t);
    if (f.length) set(r, f[0], 'controllare', f.length > 1 ? 'Più combinazioni danno questo importo: controlla quale' : 'La somma di queste fatture dà l\'importo');
  }
  // 4. fornitore non riconosciuto, ma una sola scadenza ha esattamente quell'importo
  for (const r of ribas) if (!out.has(r)) {
    const { free, mine } = pool(r), t = Math.round(r.amount * 100), one = free.map(cents).filter(d => d.c === t && gap(d.due, r.due) <= 10);
    if (!mine.length && one.length === 1) set(r, one, 'controllare', 'L\'importo torna, ma il nome del fornitore è diverso');
    else { const cited = mine.filter(d => cites(r.cause, d.number)); out.set(r, { riba: r, dues: cited.map(d => d.id), level: 'nessuna', why: cited.length ? 'Ho trovato solo una parte delle fatture, o un importo diverso' : mine.length ? 'Nessuna fattura di questo fornitore dà l\'importo' : 'Non ci sono fatture di questo fornitore da pagare' }); }
  }
  return ribas.map(r => out.get(r));
}
