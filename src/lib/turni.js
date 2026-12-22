// Turni: calcoli puri (ore, avvisi, copertura del fabbisogno), usati da admin e dipendenti
export const VENUES = {
  rest: { name: 'Restaurant', bg: '#BFDD8E', fg: '#1B1B17' },
  river: { name: 'River', bg: '#276235', fg: '#ECE7D1' },
  market: { name: 'Market', bg: '#F6D84A', fg: '#1B1B17' },
  pool: { name: 'Pool Bar', bg: '#9AD8F0', fg: '#1B1B17' },
};
export const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const ALLDAYS = [1, 2, 3, 4, 5, 6, 7];
export const CAN = { sala: 'Sala', bar: 'Bar', cucina: 'Cucina', pizzeria: 'Pizzeria', market: 'Market' };
export const NEED = { any: 'Sala o bar', ...CAN, market: 'Persone' };
const label = (k, n) => k === 'market' && n === 1 ? 'persona' : NEED[k].toLowerCase();
const ACCEPTS = { any: ['sala', 'bar'], sala: ['sala'], bar: ['bar'], cucina: ['cucina'], pizzeria: ['pizzeria'], market: ['market'] };
export const GROUPS = [['sala', 'Sala e bar'], ['cucina', 'Cucina'], ['pizzeria', 'Pizzeria'], ['market', 'Market']];
export const groupOf = first => first === 'bar' ? 'sala' : first;
export const TOLERANCE = 30; // minuti scoperti che non fanno scattare l'avviso (cambi turno)
export const MIN_REST = 11 * 60;

export const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
export const short = t => t.replace(/^0/, '').replace(/:00$/, '');
export const span = (a, b) => `${short(a)}–${short(b)}`;
export const fmtH = h => String(Math.round(h * 100) / 100).replace('.', ',');
export const work = list => list.filter(s => s.kind === 'work');
export const hoursOf = list => work(list).reduce((a, s) => a + mins(s.t_to) - mins(s.t_from), 0) / 60;
export const cell = (shifts, person, dow) => shifts.filter(s => s.person_id === person && s.dow === dow).sort((a, b) => (a.t_from || '').localeCompare(b.t_from || ''));

// avvisi di una persona nella settimana. prevSunday = turni della domenica prima
export function personAlerts(p, shifts, prevSunday = []) {
  const out = []; let last = null, worked = 0;
  const sun = work(prevSunday);
  if (sun.length) last = Math.max(...sun.map(s => mins(s.t_to))) - 1440;
  for (const d of ALLDAYS) {
    const w = work(cell(shifts, p.id, d)); if (!w.length) continue;
    worked++;
    const base = (d - 1) * 1440;
    for (let i = 1; i < w.length; i++) if (mins(w[i].t_from) < mins(w[i - 1].t_to)) { out.push({ level: 'red', dow: d, text: 'turni sovrapposti' }); break; }
    const start = base + Math.min(...w.map(s => mins(s.t_from)));
    if (last !== null && start - last < MIN_REST) out.push({ level: 'red', dow: d, text: `solo ${fmtH((start - last) / 60)} h di stacco` });
    last = base + Math.max(...w.map(s => mins(s.t_to)));
  }
  if (worked === 7) out.push({ level: 'red', text: 'nessun giorno di riposo' });
  const h = hoursOf(shifts.filter(s => s.person_id === p.id));
  if (p.contract_hours && h > Number(p.contract_hours)) out.push({ level: p.extra_ok ? 'info' : 'yellow', text: `${fmtH(h - p.contract_hours)} h ${p.extra_ok ? 'extra' : 'oltre il contratto'}` });
  return out;
}

// assegna le persone presenti ai posti richiesti: chi sa fare più cose va dove serve. Restituisce i posti vuoti per tipo
function unfilled(need, people, venue) {
  const slots = Object.keys(ACCEPTS).flatMap(k => Array(Number(need[k]) || 0).fill(k));
  const taken = new Map();
  const fits = (k, p) => k === 'market' && venue === 'market' ? true : ACCEPTS[k].some(x => p.can.includes(x));
  const place = (i, seen) => {
    for (const p of people) {
      if (seen.has(p.id) || !fits(slots[i], p)) continue;
      seen.add(p.id);
      if (!taken.has(p.id) || place(taken.get(p.id), seen)) { taken.set(p.id, i); return true; }
    }
    return false;
  };
  const miss = {};
  slots.forEach((k, i) => { if (!place(i, new Set())) miss[k] = (miss[k] || 0) + 1; });
  return miss;
}
function gaps(n, present, people) {
  const a = mins(n.t_from), b = mins(n.t_to);
  const cuts = [...new Set([a, b, ...present.flatMap(s => [mins(s.t_from), mins(s.t_to)])])].filter(x => x >= a && x <= b).sort((x, y) => x - y);
  const open = {}, out = [];
  const close = k => { const g = open[k]; if (g && g.to - g.from > TOLERANCE) out.push(g); delete open[k]; };
  for (let i = 0; i < cuts.length - 1; i++) {
    const ids = new Set(present.filter(s => mins(s.t_from) <= cuts[i] && mins(s.t_to) >= cuts[i + 1]).map(s => s.person_id));
    const miss = unfilled(n.need, people.filter(p => ids.has(p.id)), n.venue);
    for (const k of Object.keys(ACCEPTS)) {
      if (!miss[k]) { close(k); continue; }
      if (open[k]) { open[k].to = cuts[i + 1]; open[k].n = Math.max(open[k].n, miss[k]); } else open[k] = { k, n: miss[k], from: cuts[i], to: cuts[i + 1] };
    }
  }
  Object.keys(open).forEach(close);
  return out.map(g => ({ ...g, text: `manca${g.n > 1 ? 'no' : ''} ${g.n} ${label(g.k, g.n)}${g.from === a && g.to === b ? '' : ` ${hhmm(g.from)}–${hhmm(g.to)}`}` }));
}
// ok = coperto; hire = coperto solo contando posti ancora da assumere; bad = manca qualcuno
export function coverage(n, dow, shifts, people) {
  const present = work(shifts).filter(s => s.dow === dow && s.venue === n.venue);
  const miss = gaps(n, present, people);
  if (miss.length) return { status: 'bad', miss };
  const real = people.filter(p => !p.placeholder);
  const hire = gaps(n, present, real);
  return hire.length ? { status: 'hire', miss: hire } : { status: 'ok', miss: [] };
}
export const needText = need => Object.keys(NEED).filter(k => Number(need[k])).map(k => `${need[k]} ${label(k, Number(need[k]))}`).join(', ');
