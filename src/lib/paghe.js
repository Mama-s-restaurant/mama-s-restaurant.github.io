// Paghe del mese: legge "Libro unico" e "Riepilogo paghe" (programma Zucchetti) e calcola il costo del personale.
// Lavora sulle righe di pdfText.js; niente pagina e niente database.
import { MONTHS, sum, num, eur } from './gst.js';
import { line } from './pdfLine.js';

const AMT = /^-?\d{1,3}(\.\d{3})*,\d{2}$|^-?\d+,\d{2}$/, r2 = n => Math.round(n * 100) / 100;
const month = (name, year) => { const i = MONTHS.indexOf(String(name).toLowerCase()); return i < 0 ? null : `${year}-${String(i + 1).padStart(2, '0')}`; };
const label = s => s.replace(/\s+/g, 's').toLowerCase(); // nei moduli Zucchetti gli spazi delle etichette diventano "s"
export const kindOf = pages => pages.some(p => p.some(r => /^Prospetto riepilogativo elaborazione paghe/i.test(line(r)))) ? 'riepilogo'
  : pages.some(p => p.some(r => r.some(i => label(i.s) === 'vocisvariabilisdelsmese'))) ? 'libro' : null;

// ---- Libro unico: una scheda per dipendente (anche su più pagine)
export function readLibro(pages) {
  const people = new Map(), totals = {}; let period = null;
  for (const p of pages) {
    const at = t => p.findIndex(r => r.some(i => label(i.s) === t)), v = at('vocisvariabilisdelsmese');
    if (v < 0) continue; // foglio presenze o pagina vuota
    for (const r of p.slice(0, v)) { const m = /\b([a-z]+) (20\d\d)$/i.exec(line(r)), k = m && month(m[1], m[2]); if (!k) continue; if (period && period !== k) throw new Error('contiene più mesi: carica un mese per volta'); period = k; }
    const h = p[at('cognomesesnome') + 1], general = /RIEPILOGO GENERALE/.test(line(h)), id = general ? 'tot' : h[0].s;
    if (!general && !/^\d+$/.test(id)) throw new Error('non trovo il codice di un dipendente');
    const e = general ? totals : people.get(id) || { code: id, name: h.find(i => i.x > 90 && i.x < 400)?.s || '?', role: '', level: '', hired: null, ended: null, hours: 0, gross: 0, extra13: 0, extra14: 0, tips: 0, tfr: 0, comp: 0, net: 0 };
    if (!general) people.set(id, e);
    if (!general && !e.seen) { // anagrafica: si legge sulla prima pagina
      e.seen = true;
      const d = at('datasdisnascita'), iso = s => /^\d\d-\d\d-\d{4}$/.test(s || '') ? s.split('-').reverse().join('-') : null, near = (r, x) => r?.find(i => Math.abs(i.x - x) < 14)?.s;
      const end = at('sogg'), box = p.slice(d + 1, end), dates = box.find(r => iso(near(r, 77)));
      e.hired = iso(near(dates, 77)); e.ended = iso(near(dates, 123));
      const first = box[0] || []; e.level = first.filter(i => i.x > 160 && i.x < 340).map(i => i.s).find(s => /livello/i.test(s)) || '';
      e.role = box.slice(0, 4).flatMap(r => r.filter(i => i.x > 160 && i.x < 260 && /^[A-Z .'/]{5,}$/.test(i.s)).map(i => i.s)).find(s => !/^(INPS|LAVORATO|MINIMALE)$/.test(s)) || first.find(i => /co\.co|socio|collabor/i.test(i.s))?.s || '';
      const oh = p.findIndex(r => r.some(i => i.s === 'Ore ordinarie')), n = p[oh + 1];
      e.hours = r2((num(near(n, 183)) || 0) + (num(n?.find(i => i.x > 222 && i.x < 260 && AMT.test(i.s))?.s) || 0));
    }
    for (const r of p.slice(v + 1)) {
      const t = line(r), m = /^(\* \* |\* )?((?:Z|ZP|F)?\d{4,6}) (.+)/.exec(t);
      if (/^CONGUAGLIO/.test(t)) break;
      if (!m) continue;
      // colonna di destra = competenze, colonna a sinistra = trattenute; tra parentesi = già pagato in passato
      const a = r.at(-1), val = AMT.test(a.s) && a.x2 > 470 ? num(a.s) * (a.x2 < 515 ? -1 : 1) : 0;
      if (!val || r.some(i => i.s === '(')) continue;
      const add = k => { e[k] = r2((e[k] || 0) + val); }, d = m[3];
      if (/^COMPENSO/.test(d)) add('comp'); else if (m[1] === '* * ') { add('gross'); if (/^(13ma|GRATIFICA NATALIZIA|TREDICESIMA)/i.test(d)) add('extra13'); if (/^(14ma|QUATTORDICESIMA)/i.test(d)) add('extra14'); }
      else if (/^manc[ei]/i.test(d)) add('tips'); else if (/^(ACCONTO T\.?F\.?R|Quota T\.?F\.?R|Trattenuta fondo pensione|Rec\.? ?TFR)/i.test(d)) add('tfr');
    }
    const c = p.find(r => r.some(i => label(i.s) === 'totalescompetenze')), n = p.flat().filter(i => /€$/.test(i.s)).at(-1);
    if (c && AMT.test(c.at(-1).s)) e.paid = num(c.at(-1).s);
    if (n) e.net = num(n.s);
  }
  if (!period || !people.size) throw new Error('non trovo le buste paga del mese');
  const all = [...people.values()], paid = sum(all, e => e.paid);
  const list = all.filter(e => e.paid || e.gross || e.comp).map(({ seen, comp, paid, ...e }) => comp ? { ...e, kind: 'amm', gross: r2(e.gross + comp) } : { ...e, kind: 'dip' });
  // controllo: la somma delle schede deve dare il riepilogo generale del documento
  const warn = [];
  if (totals.paid && Math.abs(paid - totals.paid) > 0.01) warn.push(`Libro unico: la somma delle competenze (€ ${eur(paid)}) non torna con il riepilogo generale (€ ${eur(totals.paid)})`);
  if (totals.net && Math.abs(sum(list, e => e.net) - totals.net) > 0.01) warn.push(`Libro unico: la somma dei netti (€ ${eur(sum(list, e => e.net))}) non torna con il riepilogo generale (€ ${eur(totals.net)})`);
  if (!totals.net) warn.push('Libro unico: manca la pagina con il riepilogo generale, quindi non posso controllare i totali');
  return { period, people: list, warn };
}

// ---- Riepilogo paghe: totali del mese con i contributi a carico dell'azienda
export function readRiepilogo(pages) {
  const blocks = []; let period = null, b = null;
  for (const p of pages) for (const r of p) {
    const t = line(r); let m;
    if ((m = /Dal (\w+) (\d{4}).*? Al (\w+) (\d{4})/.exec(t))) { const from = month(m[1], m[2]), to = month(m[3], m[4]); if (!to || from !== to) throw new Error('il riepilogo comprende più mesi: serve quello di un mese solo'); if (period && period !== to) throw new Error('contiene più mesi: carica un mese per volta'); period = to; }
    else if ((m = /^NUMERO DIPENDENTI (\d+)/.exec(t))) blocks.push(b = { people: Number(m[1]), voices: [], inps: 0, bodies: 0, amm: 0, sum: null });
    else if (b) {
      const a = r.at(-1);
      if (/^Totale retribuzioni/.test(t)) b.sum = num(a.s);
      else if (b.sum === null && r.length > 1 && AMT.test(a.s)) b.voices.push([t.replace(/ -?[\d.]+,\d\d$/, ''), num(a.s)]);
      // "Totale id 1 I.N.P.S." seguito da quota azienda, quota dipendente e totale
      else if (/^Totale id \d+/.test(t)) { const v = num(r[1]?.s) || 0; if (/gestione separata/i.test(t)) b.amm += v; else if (/I\.?N\.?P\.?S/i.test(t)) b.inps += v; else b.bodies += v; }
    }
  }
  if (!period || !blocks.length) throw new Error('non trovo i totali del mese');
  const T = blocks.reduce((x, y) => y.people >= x.people ? y : x), of = re => sum(T.voices.filter(([d]) => re.test(d)), v => v[1]), warn = [];
  if (T.sum !== null && Math.abs(sum(T.voices, v => v[1]) - T.sum) > 0.01) warn.push('Riepilogo paghe: la somma delle voci non torna con il totale del documento');
  const tfrV = T.voices.filter(([d]) => /T\.?F\.?R|fondo pensione/i.test(d));
  return { period, people: T.people, gross: of(/Retribuzioni Lorde/i), tfr: tfrV.length ? sum(tfrV, v => v[1]) : null, tips: of(/\bmanc[ei]/i), amm: of(/COMP\.? ?COLL|COMPENS/i), inps: r2(T.inps), bodies: r2(T.bodies), amm_inps: r2(T.amm), warn };
}

// ---- Un mese solo, dai documenti che ci sono (e da quello già salvato)
export const EMPTY = { gross: 0, inps: 0, bodies: 0, tfr: 0, tfr_est: false, inail: 0, tips: 0, amm: 0, amm_inps: 0, note: '', has_libro: false, has_riepilogo: false };
export function mergeMonth(old, libro, riep) {
  const m = { ...EMPTY, ...old, month: (libro || riep).period }, warn = [...(libro?.warn || []), ...(riep?.warn || [])], dip = libro?.people.filter(p => p.kind === 'dip') || [];
  if (m.tfr_est) m.tfr = 0; // la stima si rifà
  if (libro) {
    m.has_libro = true;
    if (!riep && !m.has_riepilogo) Object.assign(m, { gross: sum(dip, p => p.gross), tips: sum(libro.people, p => p.tips), tfr: sum(dip, p => p.tfr), amm: sum(libro.people.filter(p => p.kind === 'amm'), p => p.gross) });
  }
  if (riep) { const { period, people, warn: w, ...x } = riep; Object.assign(m, x, { has_riepilogo: true }); }
  if (!m.tfr && libro) m.tfr = sum(dip, p => p.tfr);
  m.tfr_est = !m.tfr && m.gross > 0;
  if (m.tfr_est) m.tfr = r2(m.gross / 13.5 - m.gross * 0.005); // quota di legge, meno lo 0,50% già versato con i contributi
  if (libro) for (const [k, l, s] of [['gross', 'Il lordo', sum(dip, p => p.gross)], ['tips', 'Il totale delle mance', sum(libro.people, p => p.tips)], ['amm', 'Il compenso degli amministratori', sum(libro.people.filter(p => p.kind === 'amm'), p => p.gross)]])
    if (Math.abs(m[k] - s) > 0.05) warn.push(`${l} è diverso nei due documenti: Libro unico € ${eur(s)}, Riepilogo paghe € ${eur(m[k])}`);
  return { m, warn };
}
export const personnel = m => sum([m.gross, m.inps, m.bodies, m.tfr, m.inail]); // costo dei dipendenti: mance e amministratori a parte
// Contributi, INAIL e differenze di TFR esistono solo come totale: a testa si dividono in proporzione al lordo.
// Si lavora in centesimi e l'ultimo prende il resto, così la somma resta esatta.
export function split(m, slips) {
  const dip = slips.filter(p => p.kind === 'dip'), base = sum(dip, p => p.gross), tf = sum(dip, p => p.tfr), extra = Math.round((Number(m.inps) + Number(m.bodies) + Number(m.inail)) * 100), dt = Math.round((m.tfr - tf) * 100);
  let a = 0, b = 0, g = 0;
  return dip.map((p, i) => {
    g = r2(g + Number(p.gross)); const q = base ? g / base : (i + 1) / dip.length, ca = Math.round(extra * q), cb = Math.round(dt * q), contrib = (ca - a) / 100, tfr = r2(Number(p.tfr) + (cb - b) / 100); a = ca; b = cb;
    return { ...p, contrib, tfr, cost: sum([p.gross, contrib, tfr]) };
  });
}
